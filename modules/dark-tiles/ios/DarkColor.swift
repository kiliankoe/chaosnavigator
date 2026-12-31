// The rules for the colors are those of C3NavKit, https://github.com/toto/C3NavKit,
// Copyright (c) 2026 Thomas Kollbach, under the MIT License. Its terms are the
// same as in this project's LICENSE file.

/// Lightness on the light map and on the dark one, for grays. The steps are
/// c3nav's outlines (#666666), buildings (#aaaaaa), obstacles (#b7b7b7),
/// outdoors (#dcdcdc) and floors (#eeeeee).
private let grays: [(Double, Double)] = [
  (0, 0.78), (0.4, 0.55), (0.667, 0.235), (0.72, 0.3), (0.863, 0.075), (0.933, 0.155), (1, 0.2),
]

/// The same for colored areas, which are pastels on the light map.
private let tints: [(Double, Double)] = [
  (0, 0.85), (0.4, 0.62), (0.75, 0.38), (0.9, 0.3), (1, 0.2),
]

/// Takes and returns bytes in the order red, green, blue, unused.
func darkColor(_ light: UInt32) -> UInt32 {
  let rgb = [0, 8, 16].map { Double((light >> $0) & 0xff) / 255 }
  let (high, low) = (rgb.max()!, rgb.min()!)
  let chroma = high - low
  let lightness = (high + low) / 2
  // Colors that are almost gray lie between both rules.
  let tint = min(1, chroma / 0.12)

  let gray = interpolate(grays, at: lightness)
  let darkLightness = gray + (interpolate(tints, at: lightness) - gray) * tint
  let saturation = chroma == 0 ? 0 : chroma / (1 - abs(2 * lightness - 1))
  let darkChroma = (1 - abs(2 * darkLightness - 1)) * min(saturation, 1) * 0.6 * tint

  // Slightly cool grays, like the system's dark backgrounds.
  let cool = [0, 0.003, 0.012].map { $0 * (1 - tint) }
  var dark: UInt32 = 0xff00_0000
  for (index, value) in rgb.enumerated() {
    // Keeps the hue: each part stays where it was between the lowest and the highest.
    let position = chroma == 0 ? 0.5 : (value - low) / chroma
    let result = darkLightness + (position - 0.5) * darkChroma + cool[index]
    dark |= UInt32((min(max(result, 0), 1) * 255).rounded()) << (8 * index)
  }
  return dark
}

/// What is left of the light under c3nav's veil of 40% black.
private let veil = 0.6

/// For tiles with a veil, which nothing brighter than it can lie under. The
/// outlines above it have the color of buildings below, so they get dark, too.
func darkVeiledColor(_ light: UInt32) -> UInt32 {
  let highest = [0, 8, 16].map { (light >> $0) & 0xff }.max()!
  guard Double(highest) <= veil * 255 else { return darkColor(light) }
  return scaled(darkColor(scaled(light, by: 1 / veil)), by: veil)
}

private func scaled(_ color: UInt32, by factor: Double) -> UInt32 {
  [0, 8, 16].reduce(0xff00_0000) { result, shift in
    let value = Double((color >> shift) & 0xff) * factor
    return result | UInt32(min(value, 255).rounded()) << shift
  }
}

private func interpolate(_ points: [(Double, Double)], at value: Double) -> Double {
  for (lower, upper) in zip(points, points.dropFirst()) where value <= upper.0 {
    let fraction = (value - lower.0) / (upper.0 - lower.0)
    return lower.1 + fraction * (upper.1 - lower.1)
  }
  return points[points.count - 1].1
}

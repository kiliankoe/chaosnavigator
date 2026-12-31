import ExpoModulesCore
import SDWebImage

/// Lets expo-image load tiles recolored for a dark map, by a `dark-` in front
/// of their address and their cache key, or `dark-veiled-` for the levels where
/// c3nav draws a veil over the one below.
///
/// These tiles never count as cached. Only those that were downloaded report
/// progress.
public final class DarkTilesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DarkTiles")

    OnCreate {
      SDImageLoadersManager.shared.addLoader(DarkTileLoader.shared)
    }
  }
}

private let prefix = "dark-"
private let veiledPrefix = "dark-veiled-"

private final class DarkTileLoader: NSObject, SDImageLoader {
  static let shared = DarkTileLoader()

  private let manager = SDWebImageManager(
    cache: SDImageCache.shared,
    loader: SDWebImageDownloader.shared
  )

  func canRequestImage(for url: URL?) -> Bool {
    url?.scheme?.hasPrefix(prefix) ?? false
  }

  func requestImage(
    with url: URL?,
    options: SDWebImageOptions = [],
    context: [SDWebImageContextOption: Any]?,
    progress: SDImageLoaderProgressBlock?,
    completed: SDImageLoaderCompletedBlock?
  ) -> SDWebImageOperation? {
    let isVeiled = url?.scheme?.hasPrefix(veiledPrefix) ?? false
    let length = (isVeiled ? veiledPrefix : prefix).count
    let original = url.flatMap { URL(string: String($0.absoluteString.dropFirst(length))) }
    let keyFilter = context?[.cacheKeyFilter] as? SDWebImageCacheKeyFilter

    var context = context ?? [:]
    context[.cacheKeyFilter] = SDWebImageCacheKeyFilter { original in
      guard let url, let key = keyFilter?.cacheKey(for: url) else {
        return original.absoluteString
      }
      return String(key.dropFirst(length))
    }
    context[.imageTransformer] = DarkTileTransformer(isVeiled: isVeiled)
    // Only the light tile is stored, under the key it has on the light map.
    context[.queryCacheType] = SDImageCacheType.none.rawValue
    context[.storeCacheType] = SDImageCacheType.none.rawValue
    context[.originalQueryCacheType] = SDImageCacheType.disk.rawValue
    context[.originalStoreCacheType] = SDImageCacheType.disk.rawValue

    return manager.loadImage(with: original, options: options, context: context, progress: nil) {
      image, _, error, cacheType, finished, _ in
      if image != nil, cacheType == .none { progress?(1, 1, url) }
      completed?(image, nil, error, finished)
    }
  }

  func shouldBlockFailedURL(with url: URL, error: Error) -> Bool {
    false
  }
}

private final class DarkTileTransformer: NSObject, SDImageTransformer {
  let transformerKey: String
  private let color: (UInt32) -> UInt32

  init(isVeiled: Bool) {
    transformerKey = isVeiled ? veiledPrefix : prefix
    color = isVeiled ? darkVeiledColor : darkColor
  }

  func transformedImage(with image: UIImage, forKey key: String) -> UIImage? {
    guard let tile = image.cgImage,
      let context = CGContext(
        data: nil, width: tile.width, height: tile.height, bitsPerComponent: 8,
        bytesPerRow: tile.width * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
      ),
      let data = context.data
    else { return nil }
    context.draw(tile, in: CGRect(x: 0, y: 0, width: tile.width, height: tile.height))

    let count = tile.width * tile.height
    let pixels = data.bindMemory(to: UInt32.self, capacity: count)
    // Tiles have few colors, mostly in long runs.
    var known: [UInt32: UInt32] = [:]
    var last: (light: UInt32, dark: UInt32)?
    for index in 0..<count {
      let light = pixels[index]
      if last?.light != light {
        let dark = known[light] ?? color(light)
        known[light] = dark
        last = (light, dark)
      }
      pixels[index] = last!.dark
    }
    return context.makeImage().map {
      UIImage(cgImage: $0, scale: image.scale, orientation: image.imageOrientation)
    }
  }
}

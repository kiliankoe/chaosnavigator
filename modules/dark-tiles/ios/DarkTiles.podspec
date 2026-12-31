Pod::Spec.new do |s|
  s.name           = 'DarkTiles'
  s.version        = '1.0.0'
  s.summary        = 'Recolors the tiles of c3nav for a dark map'
  s.license        = 'MIT'
  s.author         = 'Chaosnavigator'
  s.homepage       = 'https://github.com/kiliankoe/chaosnavigator'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Brings SDWebImage. Both have to use the same one to share loaders.
  s.dependency 'ExpoImage'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end

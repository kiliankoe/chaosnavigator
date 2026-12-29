{
  description = "Congress Navigator: an app for finding your way around Chaos Communication Congress";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";

  outputs =
    { nixpkgs, ... }:
    let
      forAllSystems = nixpkgs.lib.genAttrs [
        "aarch64-darwin"
        "x86_64-linux"
      ];
    in
    {
      devShells = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
        in
        {
          # Xcode comes from the system. mkShellNoCC keeps a Nix SDK from shadowing it.
          default = pkgs.mkShellNoCC {
            packages = [
              pkgs.biome
              pkgs.jq
              pkgs.nodejs_24
              pkgs.pnpm
              pkgs.shellcheck
            ]
            ++ pkgs.lib.optional pkgs.stdenv.hostPlatform.isDarwin pkgs.cocoapods;
          };
        }
      );
    };
}

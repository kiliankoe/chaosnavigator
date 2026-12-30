const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");
const recorded = require("./scripts/recorded");

const config = getDefaultConfig(__dirname);

// Metro would serve these files to anyone on the network, personal ones too.
const fixtures = path.join(__dirname, "fixtures", path.sep);
config.resolver.blockList = [
  config.resolver.blockList ?? [],
  new RegExp(`^${fixtures.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")}`),
].flat();

const { enhanceMiddleware } = config.server;
config.server.enhanceMiddleware = (middleware, server) => {
  const enhanced = enhanceMiddleware?.(middleware, server) ?? middleware;
  return (request, response, next) =>
    recorded(request, response, () => enhanced(request, response, next));
};

module.exports = config;

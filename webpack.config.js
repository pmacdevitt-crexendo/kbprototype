// Build for a NetSapiens Flow remote. Adapted from netsapiens/flow-sdk-demo:
// the three platform hard rejects (chunk SRI, source maps with sourcesContent,
// flow-sdk NOT shared) are all handled here — do not "simplify" them away.
const ModuleFederationPlugin = require('webpack/lib/container/ModuleFederationPlugin');
const { SubresourceIntegrityPlugin } = require('webpack-subresource-integrity');
const webpack = require('webpack');
const path = require('path');
const pkg = require('./package.json');

// The ONE identifier to maintain: the Module Federation container name. It is
// the registration's `webpack_module`; Flow derives the app id from it
// (crexendoKbHelp -> crexendo-kb-help). MF_NAME overrides it for a local
// registration beside the published one, e.g. MF_NAME=crexendoKbHelpLocal.
const MODULE_NAME = process.env.MF_NAME || 'crexendoKbHelp';
if (!/^[A-Za-z_$][\w$]*$/.test(MODULE_NAME)) {
  throw new Error(
    `MF_NAME must be a JavaScript identifier, got "${MODULE_NAME}"`,
  );
}

// Build stamp (flow-sdk 0.4): Flow reads name, version and author from the
// first line of remoteEntry.js. Bump package.json "version" for every release.
const stamp = { name: pkg.name, version: pkg.version, author: pkg.author };
for (const [field, value] of Object.entries(stamp)) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`package.json "${field}" is required for the build stamp`);
  }
}

const DEV_PORT = 5021;

module.exports = (_env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    mode: argv.mode || 'development',
    // No `main` entry: the federation container (remoteEntry.js) is the only
    // entry Flow loads, and a second, unloaded main.js is flagged by the
    // verifier as an undeclared file.
    entry: {},
    // REQUIRED: verification rejects a bundle without source maps.
    devtool: 'source-map',
    // CLASSIC SCRIPT ENTRY, on purpose. The ES-module entry (flow-sdk 0.4,
    // `experiments.outputModule` + `library: { type: 'module' }`) needs the
    // host to serve an integrity probe; doc46 does not, and refuses it with
    // "Integrity probe not served (404); module entries are not loaded".
    // A classic entry loads on every Flow build. Move to the module entry only
    // once every target server supports it (MIGRATION-0.3.x-TO-0.4.x.md Part 2).
    output: {
      path: path.resolve(__dirname, 'dist'),
      publicPath: isProduction ? 'auto' : `http://localhost:${DEV_PORT}/`,
      filename: isProduction ? '[name].[contenthash].js' : '[name].js',
      chunkFilename: isProduction ? '[id].[contenthash].js' : '[id].js',
      // REQUIRED for SRI to be enforced on cross-origin chunks.
      crossOriginLoading: 'anonymous',
      clean: true,
    },
    // nodeEnv 'production' in every mode keeps the bundled JSX runtime matched
    // to the host's production React. The tray portals through react-dom, so
    // the default cache group is switched off (see the create-flow-app skill).
    optimization: {
      nodeEnv: 'production',
      splitChunks: { cacheGroups: { default: false } },
    },
    resolve: { extensions: ['.tsx', '.ts', '.js', '.jsx'] },
    module: {
      rules: [
        {
          test: /\.(ts|tsx)$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                '@babel/preset-env',
                [
                  '@babel/preset-react',
                  { runtime: 'automatic', development: false },
                ],
                '@babel/preset-typescript',
              ],
            },
          },
        },
      ],
    },
    plugins: [
      new ModuleFederationPlugin({
        name: MODULE_NAME,
        filename: 'remoteEntry.js',
        exposes: { './App': './src/App' },
        // Host-provided singletons only. Never add @netsapiens/flow-sdk here.
        //
        // `import: false` = take the host's copy, and bundle no fallback copy.
        // The fallbacks were never downloaded in the portal (Flow always
        // supplies these three), but the platform analyser still scans them:
        // loglevel's copy raised `document-cookie` and `raw-web-storage`, and
        // react / react-dom raised `react-internals`. Without the fallbacks the
        // bundle carries none of those. Checked on doc46 (Flow 46.0.0): the
        // app loaded only remoteEntry.js, its own chunk and the SDK chunk.
        shared: {
          react: {
            singleton: true,
            requiredVersion: '^19.2.0',
            import: false,
          },
          'react-dom': {
            singleton: true,
            requiredVersion: '^19.2.0',
            import: false,
          },
          loglevel: {
            singleton: true,
            requiredVersion: '^1.9.2',
            import: false,
          },
        },
      }),
      new webpack.BannerPlugin({
        banner: `/*! flow-app ${JSON.stringify(stamp)} */`,
        raw: true,
        test: /remoteEntry\.js$/,
        stage: webpack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE_SIZE + 1,
      }),
      ...(isProduction
        ? [new SubresourceIntegrityPlugin({ hashFuncNames: ['sha384'] })]
        : []),
      new webpack.DefinePlugin({ __MF_NAME__: JSON.stringify(MODULE_NAME) }),
    ],
    devServer: {
      port: DEV_PORT,
      allowedHosts: ['localhost', '127.0.0.1'],
      hot: false,
      liveReload: false,
      client: false,
      webSocketServer: false,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Private-Network': 'true',
      },
    },
  };
};

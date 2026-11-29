const path = require('path');
const crypto = require('crypto');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const { Compilation, ExternalModule, sources } = require('webpack');

// WordPress 6.0 to 6.4 refuse to register a block.json script without a
// sibling <name>.asset.php, so write one per entry listing the wp-* handles
// it uses. wp-element is always listed: .babelrc compiles JSX to the global
// wp.element.createElement, which no file imports.
class AssetPhpPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap('AssetPhpPlugin', (compilation) => {
      compilation.hooks.processAssets.tap(
        { name: 'AssetPhpPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_ANALYSE },
        () => {
          for (const [name, entrypoint] of compilation.entrypoints) {
            const deps = new Set(['wp-element']);
            for (const chunk of entrypoint.chunks) {
              for (const outer of compilation.chunkGraph.getChunkModulesIterable(chunk)) {
                // Production builds fold externals into a ConcatenatedModule.
                for (const module of outer.modules || [outer]) {
                  if (module instanceof ExternalModule && module.userRequest.startsWith('@wordpress/')) {
                    deps.add(module.userRequest.replace('@wordpress/', 'wp-'));
                  }
                }
              }
            }
            const js = compilation.getAsset(`${name}.js`);
            const version = crypto.createHash('md5').update(js.source.source()).digest('hex').slice(0, 20);
            const list = [...deps].sort().map((dep) => `'${dep}'`).join(', ');
            compilation.emitAsset(
              `${name}.asset.php`,
              new sources.RawSource(`<?php return array('dependencies' => array(${list}), 'version' => '${version}');\n`)
            );
          }
        }
      );
    });
  }
}

module.exports = (env, argv) => {
  const isProduction = argv.mode === 'production';

  return {
    entry: {
      'alert-box': './blocks/alert-box/index.js',
      'alert-box-view': './blocks/alert-box/view.js',
      'latest-posts': './blocks/latest-posts/index.js'
    },
    output: {
      filename: '[name].js',
      path: path.resolve(__dirname, 'build'),
      clean: true,
    },
    module: {
      rules: [
        {
          test: /\.jsx?$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              cacheDirectory: true,
            },
          },
        },
        {
          test: /\.s?css$/,
          use: [
            MiniCssExtractPlugin.loader,
            'css-loader',
            {
              loader: 'sass-loader',
              options: {
                sassOptions: {
                  outputStyle: isProduction ? 'compressed' : 'expanded',
                },
              },
            },
          ],
        },
      ],
    },
    plugins: [
      new MiniCssExtractPlugin({
        filename: '[name].css',
      }),
      new AssetPhpPlugin(),
    ],
    externals: {
      '@wordpress/blocks': ['wp', 'blocks'],
      '@wordpress/block-editor': ['wp', 'blockEditor'],
      '@wordpress/components': ['wp', 'components'],
      '@wordpress/element': ['wp', 'element'],
      '@wordpress/i18n': ['wp', 'i18n'],
      '@wordpress/data': ['wp', 'data'],
      '@wordpress/date': ['wp', 'date'],
      '@wordpress/html-entities': ['wp', 'htmlEntities'],
    },
    devtool: isProduction ? false : 'source-map',
    performance: {
      hints: isProduction ? 'warning' : false,
    },
  };
};

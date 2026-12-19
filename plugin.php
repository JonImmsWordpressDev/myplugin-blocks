<?php
/**
 * Plugin Name: MyPlugin Blocks
 * Plugin URI: https://example.com/myplugin-blocks
 * Description: Custom Gutenberg blocks for WordPress - includes alert boxes and dynamic post listings
 * Version: 1.0.0
 * Requires at least: 6.0
 * Requires PHP: 7.4
 * Author: Your Name
 * Author URI: https://example.com
 * License: GPL v2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: myplugin-blocks
 * Domain Path: /languages
 */

// Prevent direct access
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

// Define plugin constants
define( 'MYPLUGIN_BLOCKS_VERSION', '1.0.0' );
define( 'MYPLUGIN_BLOCKS_PATH', plugin_dir_path( __FILE__ ) );
define( 'MYPLUGIN_BLOCKS_URL', plugin_dir_url( __FILE__ ) );

/**
 * Register all blocks in the blocks directory
 */
function myplugin_register_blocks() {
    $blocks_dir = MYPLUGIN_BLOCKS_PATH . 'blocks';

    // Security: Validate directory exists and is readable
    if ( ! is_dir( $blocks_dir ) || ! is_readable( $blocks_dir ) ) {
        return;
    }

    // Use scandir instead of glob for better security
    $items = scandir( $blocks_dir );

    if ( false === $items ) {
        return;
    }

    foreach ( $items as $item ) {
        // Skip hidden files and parent directory references
        if ( '.' === $item[0] ) {
            continue;
        }

        $block_path = $blocks_dir . '/' . $item;
        $block_json = $block_path . '/block.json';

        // Verify it's a directory with block.json
        if ( is_dir( $block_path ) && file_exists( $block_json ) ) {
            register_block_type( $block_path, myplugin_blocks_register_args( $block_path ) );
        }
    }
}
add_action( 'init', 'myplugin_register_blocks' );

/**
 * Extra register_block_type() arguments for one block folder.
 *
 * WordPress reads the block.json "render" field only from 6.1. Below that, a
 * block with a render.php gets the same render_callback core 6.1+ builds, so
 * dynamic blocks still print on the front end of 6.0 sites.
 *
 * @param string $block_path Absolute path to the block folder.
 * @return array
 */
function myplugin_blocks_register_args( $block_path ) {
    $template = $block_path . '/render.php';

    if ( is_wp_version_compatible( '6.1' ) || ! file_exists( $template ) ) {
        return array();
    }

    return array(
        'render_callback' => static function ( $attributes, $content, $block ) use ( $template ) {
            ob_start();
            require $template;
            return ob_get_clean();
        },
    );
}

/**
 * Load plugin text domain for translations
 */
function myplugin_blocks_load_textdomain() {
    load_plugin_textdomain(
        'myplugin-blocks',
        false,
        dirname( plugin_basename( __FILE__ ) ) . '/languages'
    );
}
add_action( 'plugins_loaded', 'myplugin_blocks_load_textdomain' );

/**
 * Translate the Alert Box close button's accessible name on the front end.
 *
 * save() stores aria-label="Close alert" as a literal so saved markup does not
 * depend on the editor's locale; the translation is applied at render time.
 *
 * @param string $block_content Rendered block HTML.
 * @return string
 */
function myplugin_blocks_translate_alert_close_label( $block_content ) {
    if ( false === strpos( $block_content, 'alert-close' ) ) {
        return $block_content;
    }

    $label = __( 'Close alert', 'myplugin-blocks' );

    if ( 'Close alert' === $label ) {
        return $block_content;
    }

    if ( class_exists( 'WP_HTML_Tag_Processor' ) ) {
        $tags = new WP_HTML_Tag_Processor( $block_content );

        while ( $tags->next_tag( array( 'tag_name' => 'button', 'class_name' => 'alert-close' ) ) ) {
            if ( 'Close alert' === $tags->get_attribute( 'aria-label' ) ) {
                $tags->set_attribute( 'aria-label', $label );
            }
        }

        return $tags->get_updated_html();
    }

    // WordPress 6.0 and 6.1 have no WP_HTML_Tag_Processor.
    return preg_replace_callback(
        '/<button\b[^>]*\bclass="alert-close"[^>]*>/',
        static function ( $match ) use ( $label ) {
            return str_replace( 'aria-label="Close alert"', 'aria-label="' . esc_attr( $label ) . '"', $match[0] );
        },
        $block_content
    );
}
add_filter( 'render_block_myplugin/alert-box', 'myplugin_blocks_translate_alert_close_label' );

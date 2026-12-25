<?php
/**
 * Render template for the Latest Posts block.
 *
 * WordPress buffers this file's output itself (block.json "render"), so the
 * template echoes its markup and returns nothing.
 *
 * @param array    $attributes Block attributes
 * @param string   $content    Block content
 * @param WP_Block $block      Block instance
 * @return string Rendered block HTML
 */

// Extract attributes with defaults
$number_of_posts = isset($attributes['numberOfPosts']) ? absint($attributes['numberOfPosts']) : 5;
$display_excerpt = isset($attributes['displayExcerpt']) ? (bool) $attributes['displayExcerpt'] : true;
$display_date = isset($attributes['displayDate']) ? (bool) $attributes['displayDate'] : true;
$display_author = isset($attributes['displayAuthor']) ? (bool) $attributes['displayAuthor'] : false;
$display_featured_image = isset($attributes['displayFeaturedImage']) ? (bool) $attributes['displayFeaturedImage'] : false;
$order = isset($attributes['order']) && 'asc' === strtolower($attributes['order']) ? 'asc' : 'desc';
// No saved heading means the block predates the setting: show the translated default.
$heading = isset($attributes['heading']) ? (string) $attributes['heading'] : __('Latest Posts', 'myplugin-blocks');
$has_heading = '' !== trim(wp_strip_all_tags($heading));
$heading_level = isset($attributes['headingLevel']) ? min(5, max(2, (int) $attributes['headingLevel'])) : 3;
// Post titles sit one level below the block heading, or take its level when there is none.
$title_level = $has_heading ? $heading_level + 1 : $heading_level;
$categories = isset($attributes['categories']) && is_array($attributes['categories'])
    ? array_values(array_unique(array_filter(array_map('absint', $attributes['categories']))))
    : array();

// Drop categories deleted since the block was saved. With none left, show posts
// from every category, as the editor's then-empty Categories field says.
if (!empty($categories)) {
    $existing_categories = get_terms(array(
        'taxonomy'   => 'category',
        'include'    => $categories,
        'fields'     => 'ids',
        'hide_empty' => false,
    ));
    if (!is_wp_error($existing_categories)) {
        $categories = array_map('absint', $existing_categories);
    }
}

// Query posts
$query_args = array(
    'posts_per_page' => $number_of_posts,
    'post_status'    => 'publish',
    'order'          => $order,
    'orderby'        => 'date',
    'no_found_rows'  => true,
    // Without this, WordPress prepends sticky posts on top of the count, as
    // this query is flagged is_home. Core's Latest Posts block does the same.
    'ignore_sticky_posts' => true,
);

// An empty list keeps the default: posts from every category.
if (!empty($categories)) {
    $query_args['category__in'] = $categories;
}

$recent_posts = new WP_Query($query_args);

// Generate wrapper attributes
$wrapper_attributes = get_block_wrapper_attributes(array(
    'class' => 'latest-posts',
));

?>

<div <?php echo $wrapper_attributes; ?>>
    <?php if ($has_heading) : ?>
        <h<?php echo $heading_level; ?> class="latest-posts-heading"><?php echo wp_kses_post($heading); ?></h<?php echo $heading_level; ?>>
    <?php endif; ?>

    <?php if ($recent_posts->have_posts()) : ?>
        <ul class="latest-posts-list">
            <?php while ($recent_posts->have_posts()) : $recent_posts->the_post(); ?>
                <?php
                // An untitled post would otherwise get links with no accessible name.
                // Same fallback string as the editor preview.
                $post_title = get_the_title();
                if ('' === trim(wp_strip_all_tags($post_title))) {
                    $post_title = __('(No title)', 'myplugin-blocks');
                }
                ?>
                <li class="latest-post-item">
                    <?php if ($display_featured_image && has_post_thumbnail()) : ?>
                        <div class="post-thumbnail">
                            <a href="<?php echo esc_url(get_permalink()); ?>" aria-label="<?php echo esc_attr(wp_strip_all_tags($post_title)); ?>">
                                <?php the_post_thumbnail('medium'); ?>
                            </a>
                        </div>
                    <?php endif; ?>

                    <div class="post-content">
                        <h<?php echo $title_level; ?> class="post-title">
                            <a href="<?php echo esc_url(get_permalink()); ?>">
                                <?php echo esc_html($post_title); ?>
                            </a>
                        </h<?php echo $title_level; ?>>

                        <?php if ($display_date || $display_author) : ?>
                            <div class="post-meta">
                                <?php if ($display_date) : ?>
                                    <span class="post-date">
                                        <?php echo esc_html(get_the_date()); ?>
                                    </span>
                                <?php endif; ?>

                                <?php if ($display_author) : ?>
                                    <span class="post-author">
                                        <?php
                                        printf(
                                            /* translators: %s: author name */
                                            esc_html__('by %s', 'myplugin-blocks'),
                                            esc_html(get_the_author())
                                        );
                                        ?>
                                    </span>
                                <?php endif; ?>
                            </div>
                        <?php endif; ?>

                        <?php if ($display_excerpt) : ?>
                            <div class="post-excerpt">
                                <?php echo wp_kses_post(get_the_excerpt()); ?>
                            </div>
                        <?php endif; ?>
                    </div>
                </li>
            <?php endwhile; ?>
        </ul>
    <?php else : ?>
        <p><?php echo esc_html__('No posts found.', 'myplugin-blocks'); ?></p>
    <?php endif; ?>
</div>

<?php
// Reset post data
wp_reset_postdata();

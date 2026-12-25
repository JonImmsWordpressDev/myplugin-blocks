import { registerBlockType } from '@wordpress/blocks';
import { useBlockProps, InspectorControls, BlockControls, RichText } from '@wordpress/block-editor';
import { PanelBody, RangeControl, ToggleControl, SelectControl, FormTokenField, ToolbarGroup, ToolbarDropdownMenu } from '@wordpress/components';
import { __, sprintf } from '@wordpress/i18n';
import { useSelect } from '@wordpress/data';
import { dateI18n, getSettings as getDateSettings } from '@wordpress/date';
import { decodeEntities } from '@wordpress/html-entities';
import './style.scss';

const HEADING_LEVELS = [2, 3, 4, 5];

function Edit({ attributes, setAttributes }) {
    const { numberOfPosts, displayExcerpt, displayDate, displayAuthor, displayFeaturedImage, categories, order } = attributes;
    // Blocks saved before the heading setting have no value: show the same default as render.php.
    const heading = attributes.heading === undefined ? __('Latest Posts', 'myplugin-blocks') : attributes.heading;
    const headingLevel = Math.min(5, Math.max(2, parseInt(attributes.headingLevel, 10) || 3));
    const hasHeading = heading.replace(/<[^>]*>/g, '').trim() !== '';
    const HeadingTag = `h${headingLevel}`;
    const TitleTag = `h${hasHeading ? headingLevel + 1 : headingLevel}`;
    const categoryIds = Array.isArray(categories) ? categories : [];

    const categoryList = useSelect(
        (select) => select('core').getEntityRecords('taxonomy', 'category', {
            per_page: -1,
            context: 'view',
        }),
        []
    );

    const categoryNameById = {};
    const categoryIdByName = {};
    (categoryList || []).forEach((category) => {
        const name = decodeEntities(category.name);
        categoryNameById[category.id] = name;
        categoryIdByName[name.toLowerCase()] = category.id;
    });

    // Like render.php, ignore categories deleted since the block was saved, so the
    // preview matches the front end and the (then empty) Categories field.
    const queryCategoryIds = categoryList
        ? categoryIds.filter((id) => categoryNameById[id] !== undefined)
        : categoryIds;

    const posts = useSelect(
        (select) => {
            const query = {
                per_page: numberOfPosts,
                _embed: true,
                order: order,
                orderby: 'date',
            };
            if (queryCategoryIds.length) {
                query.categories = queryCategoryIds.join(',');
            }
            return select('core').getEntityRecords('postType', 'post', query);
        },
        [numberOfPosts, order, queryCategoryIds.join(',')]
    );

    const selectedCategoryNames = categoryList
        ? categoryIds.map((id) => categoryNameById[id]).filter(Boolean)
        : [];

    const onCategoriesChange = (tokens) => {
        const ids = [];
        tokens.forEach((token) => {
            const name = typeof token === 'string' ? token : token.value;
            const id = categoryIdByName[String(name).trim().toLowerCase()];
            if (id && !ids.includes(id)) {
                ids.push(id);
            }
        });
        setAttributes({ categories: ids });
    };

    const blockProps = useBlockProps({
        className: 'latest-posts',
    });

    // Match get_the_date() on the front end: the site's date format, in the site's timezone and locale.
    const dateFormat = getDateSettings().formats.date;

    return (
        <>
            <BlockControls>
                <ToolbarGroup>
                    <ToolbarDropdownMenu
                        icon={<strong>{`H${headingLevel}`}</strong>}
                        label={__('Change heading level', 'myplugin-blocks')}
                        controls={HEADING_LEVELS.map((level) => ({
                            title: sprintf(
                                /* translators: %d: heading level, e.g. 2 */
                                __('Heading %d', 'myplugin-blocks'),
                                level
                            ),
                            isActive: level === headingLevel,
                            onClick: () => setAttributes({ headingLevel: level }),
                        }))}
                    />
                </ToolbarGroup>
            </BlockControls>
            <InspectorControls>
                <PanelBody title={__('Post Settings', 'myplugin-blocks')}>
                    <RangeControl
                        label={__('Number of Posts', 'myplugin-blocks')}
                        value={numberOfPosts}
                        onChange={(value) => setAttributes({ numberOfPosts: value })}
                        min={1}
                        max={10}
                    />
                    <SelectControl
                        label={__('Order', 'myplugin-blocks')}
                        value={order}
                        options={[
                            { label: __('Newest First', 'myplugin-blocks'), value: 'desc' },
                            { label: __('Oldest First', 'myplugin-blocks'), value: 'asc' },
                        ]}
                        onChange={(value) => setAttributes({ order: value })}
                    />
                    <FormTokenField
                        label={__('Categories', 'myplugin-blocks')}
                        value={selectedCategoryNames}
                        suggestions={Object.values(categoryNameById)}
                        onChange={onCategoriesChange}
                        disabled={!categoryList}
                        __experimentalExpandOnFocus
                        __experimentalShowHowTo={false}
                        __nextHasNoMarginBottom
                    />
                    <p className="components-base-control__help">
                        {__('Leave empty to show posts from all categories.', 'myplugin-blocks')}
                    </p>
                </PanelBody>
                <PanelBody title={__('Display Settings', 'myplugin-blocks')}>
                    <ToggleControl
                        label={__('Display Featured Image', 'myplugin-blocks')}
                        checked={displayFeaturedImage}
                        onChange={(value) => setAttributes({ displayFeaturedImage: value })}
                    />
                    <ToggleControl
                        label={__('Display Date', 'myplugin-blocks')}
                        checked={displayDate}
                        onChange={(value) => setAttributes({ displayDate: value })}
                    />
                    <ToggleControl
                        label={__('Display Author', 'myplugin-blocks')}
                        checked={displayAuthor}
                        onChange={(value) => setAttributes({ displayAuthor: value })}
                    />
                    <ToggleControl
                        label={__('Display Excerpt', 'myplugin-blocks')}
                        checked={displayExcerpt}
                        onChange={(value) => setAttributes({ displayExcerpt: value })}
                    />
                </PanelBody>
            </InspectorControls>

            <div {...blockProps}>
                <RichText
                    tagName={HeadingTag}
                    className="latest-posts-heading"
                    value={heading}
                    onChange={(value) => setAttributes({ heading: value })}
                    placeholder={__('Add a heading, or leave empty for none', 'myplugin-blocks')}
                    aria-label={__('Latest Posts heading', 'myplugin-blocks')}
                />
                {!posts ? (
                    <p>{__('Loading...', 'myplugin-blocks')}</p>
                ) : posts.length === 0 ? (
                    <p>{__('No posts found.', 'myplugin-blocks')}</p>
                ) : (
                    <ul className="latest-posts-list">
                        {posts.map((post) => {
                            const featuredImage = post._embedded?.['wp:featuredmedia']?.[0]?.source_url;
                            const author = post._embedded?.author?.[0]?.name;
                            const title = decodeEntities(post.title.rendered);

                            return (
                                <li key={post.id} className="latest-post-item">
                                    {displayFeaturedImage && featuredImage && (
                                        <div className="post-thumbnail">
                                            <img src={featuredImage} alt={title} />
                                        </div>
                                    )}
                                    <div className="post-content">
                                        <TitleTag className="post-title">
                                            <a href={post.link}>{title || __('(No title)', 'myplugin-blocks')}</a>
                                        </TitleTag>
                                        <div className="post-meta">
                                            {displayDate && (
                                                <span className="post-date">
                                                    {dateI18n(dateFormat, post.date_gmt ? `${post.date_gmt}Z` : post.date)}
                                                </span>
                                            )}
                                            {displayAuthor && author && (
                                                <span className="post-author">
                                                    {sprintf(
                                                        /* translators: %s: author name */
                                                        __('by %s', 'myplugin-blocks'),
                                                        author
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        {displayExcerpt && post.excerpt.rendered && (
                                            <div
                                                className="post-excerpt"
                                                dangerouslySetInnerHTML={{ __html: post.excerpt.rendered }}
                                            />
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </>
    );
}

registerBlockType('myplugin/latest-posts', {
    edit: Edit,
});

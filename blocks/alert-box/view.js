const FOCUSABLE = [
    'a[href]',
    'area[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    'iframe',
    'summary',
    '[contenteditable=""]',
    '[contenteditable="true"]',
    '[tabindex]',
].join(',');

function isFocusable(element) {
    if (element.tabIndex < 0 || element.closest('[inert]')) {
        return false;
    }

    return element.getClientRects().length > 0;
}

// The close button sits inside the alert, so hiding the alert would drop
// focus to <body>. Move it to the nearest focusable element instead.
function focusTarget(alert) {
    const candidates = Array.from(document.querySelectorAll(FOCUSABLE)).filter(
        (element) => !alert.contains(element) && isFocusable(element)
    );

    const next = candidates.find(
        (element) => alert.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING
    );

    if (next) {
        return next;
    }

    const previous = candidates.filter(
        (element) => alert.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING
    );

    return previous.length ? previous[previous.length - 1] : null;
}

function focusParent(alert) {
    const parent = alert.parentElement;

    if (!parent) {
        return;
    }

    if (parent.hasAttribute('tabindex')) {
        parent.focus();
        return;
    }

    parent.setAttribute('tabindex', '-1');
    parent.addEventListener('blur', () => parent.removeAttribute('tabindex'), { once: true });
    parent.focus();
}

document.addEventListener('click', (event) => {
    const button = event.target.closest('.wp-block-myplugin-alert-box .alert-close');

    if (!button) {
        return;
    }

    const alert = button.closest('.wp-block-myplugin-alert-box');
    const hadFocus = alert.contains(document.activeElement);
    const target = hadFocus ? focusTarget(alert) : null;

    alert.style.display = 'none';

    if (!hadFocus) {
        return;
    }

    if (target) {
        target.focus();
    } else {
        focusParent(alert);
    }
});

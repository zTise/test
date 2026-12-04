// ========================================
// MENU MOBILE
// ========================================

const toggleBtn = document.getElementById('toggle-btn');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');

function closeMenu() {
    sidebar?.classList.remove('open');
    overlay?.classList.remove('active');
    toggleBtn?.setAttribute('aria-expanded', 'false');
}

toggleBtn?.addEventListener('click', () => {
    const isOpen = sidebar?.classList.toggle('open') ?? false;
    overlay?.classList.toggle('active', isOpen);
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
});

overlay?.addEventListener('click', closeMenu);

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
});

const currentPage =
    window.location.pathname.split('/').pop() || 'index.html';

document.querySelectorAll('.top-nav a').forEach((link) => {
    const linkPage = link.getAttribute('href')
        ?.split('?')[0]
        .split('#')[0]
        .split('/')
        .pop();

    link.classList.toggle('active', linkPage === currentPage);
});


// ========================================
// WINDOWS
// ========================================

let topZIndex = 10;
const windowStates = [];

const FOXY_TRIGGER_ATTEMPTS = 5;
const FOXY_REARM_MARGIN = 18;

let foxyFloorAttempts = 0;
let foxyTriggered = false;
let armedForNextFloorHit = true;

function rectsOverlap(a, b, margin = 12) {
    return !(
        a.right + margin < b.left ||
        a.left - margin > b.right ||
        a.bottom + margin < b.top ||
        a.top - margin > b.bottom
    );
}

function triggerFoxyJumpscare() {
    if (foxyTriggered) return;
    foxyTriggered = true;

    document.getElementById('foxy-jumpscare')?.remove();

    const scare = document.createElement('div');
    scare.id = 'foxy-jumpscare';
    scare.style.cssText = `
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.92);
        z-index: 99999;
        pointer-events: none;
    `;

    const image = document.createElement('img');
    image.src = 'images/foxy.gif';
    image.alt = 'Foxy jumpscare';
    image.style.cssText = `
        width: min(80vw, 640px);
        max-height: 80vh;
        object-fit: contain;
    `;

    scare.appendChild(image);
    document.body.appendChild(scare);
    setTimeout(() => scare.remove(), 500);
}

function registerFloorAttempt() {
    if (foxyTriggered || !armedForNextFloorHit) return;

    armedForNextFloorHit = false;

    if (++foxyFloorAttempts >= FOXY_TRIGGER_ATTEMPTS) {
        triggerFoxyJumpscare();
    }
}

function clampWindowPosition(state, countFloorAttempt = false) {
    const rect = state.box.getBoundingClientRect();
    const margin = 56;

    const maxLeft = Math.max(margin, innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, innerHeight - rect.height - margin);

    const left = Math.min(Math.max(rect.left, margin), maxLeft);
    const top = Math.min(Math.max(rect.top, margin), maxTop);

    if (countFloorAttempt && rect.top >= maxTop) {
        registerFloorAttempt();
    } else if (countFloorAttempt && rect.top < maxTop - FOXY_REARM_MARGIN) {
        armedForNextFloorHit = true;
    }

    state.x += left - rect.left;
    state.y += top - rect.top;
}

function moveWindow(state, animate = false) {
    state.box.style.transition = animate ? 'transform 0.2s ease' : '';
    state.box.style.transform = `translate(${state.x}px, ${state.y}px)`;

    if (animate) {
        setTimeout(() => {
            state.box.style.transition = '';
        }, 210);
    }
}

function pushOverlappingWindows(activeState) {
    if (innerWidth <= 700) return;

    const activeRect = activeState.box.getBoundingClientRect();

    windowStates.forEach((state) => {
        if (state === activeState || state.box.classList.contains('closed')) {
            return;
        }

        const rect = state.box.getBoundingClientRect();
        if (!rectsOverlap(activeRect, rect)) return;

        if (state.savedBeforePush === null) {
            state.savedBeforePush = { x: state.x, y: state.y };
        }

        const gap = 16;
        const moves = [
            { x: activeRect.right + gap - rect.left, y: 0 },
            { x: 0, y: activeRect.bottom + gap - rect.top },
            { x: activeRect.left - gap - rect.right, y: 0 },
            { x: 0, y: activeRect.top - gap - rect.bottom }
        ];

        const fits = ({ x, y }) =>
            rect.left + x >= 12 &&
            rect.right + x <= innerWidth - 12 &&
            rect.top + y >= 12 &&
            rect.bottom + y <= innerHeight - 12;

        const candidates = moves.filter(fits);
        const options = candidates.length ? candidates : moves;

        const bestMove = options.reduce((best, move) =>
            Math.hypot(move.x, move.y) < Math.hypot(best.x, best.y)
                ? move
                : best
        );

        state.x += bestMove.x;
        state.y += bestMove.y;

        clampWindowPosition(state);
        moveWindow(state, true);
    });
}

function releasePushedWindows(activeState) {
    const activeRect = activeState.box.getBoundingClientRect();

    windowStates.forEach((state) => {
        if (state === activeState || !state.savedBeforePush) return;

        const currentRect = state.box.getBoundingClientRect();
        const deltaX = state.savedBeforePush.x - state.x;
        const deltaY = state.savedBeforePush.y - state.y;

        const restoredRect = {
            left: currentRect.left + deltaX,
            right: currentRect.right + deltaX,
            top: currentRect.top + deltaY,
            bottom: currentRect.bottom + deltaY
        };

        if (!rectsOverlap(activeRect, restoredRect)) {
            state.x = state.savedBeforePush.x;
            state.y = state.savedBeforePush.y;
            state.savedBeforePush = null;
            moveWindow(state, true);
        }
    });
}

document.querySelectorAll('.box').forEach((box) => {
    const header = box.querySelector('.box-header');
    const minBtn = box.querySelector('.btn-min');

    if (!header) return;

    const isClock = box.classList.contains('clock-widget');

    const state = {
        box,
        x: 0,
        y: 0,
        savedBeforePush: null
    };

    windowStates.push(state);

    box.addEventListener('mousedown', () => {
        box.style.zIndex = ++topZIndex;
    });

    minBtn?.addEventListener('click', (event) => {
        event.stopPropagation();

        box.classList.toggle('minimized');

        const minimized = box.classList.contains('minimized');
        minBtn.textContent = minimized ? '□' : '_';
        minBtn.title = minimized ? 'Expandir' : 'Minimizar';

        requestAnimationFrame(() => {
            clampWindowPosition(state);
            moveWindow(state);

            if (minimized) {
                releasePushedWindows(state);
            } else {
                pushOverlappingWindows(state);
            }
        });
    });

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let dragOriginX = 0;
    let dragOriginY = 0;

    header.addEventListener('mousedown', (event) => {
        if (innerWidth <= 700 || event.target.closest('.win-btn')) return;

        dragging = true;
        state.savedBeforePush = null;

        startX = event.clientX;
        startY = event.clientY;
        dragOriginX = state.x;
        dragOriginY = state.y;
    });

    window.addEventListener('mousemove', (event) => {
        if (!dragging) return;

        state.x = dragOriginX + event.clientX - startX;
        state.y = dragOriginY + event.clientY - startY;

        moveWindow(state);
        clampWindowPosition(state, true);
        moveWindow(state);
    });

    window.addEventListener('mouseup', () => {
        if (!dragging) return;

        dragging = false;

        pushOverlappingWindows(state);
        releasePushedWindows(state);
    });

    header.addEventListener('dblclick', (event) => {
        if (event.target.closest('.win-btn')) return;

        state.x = 0;
        state.y = 0;
        state.savedBeforePush = null;

        moveWindow(state);

        requestAnimationFrame(() => {
            releasePushedWindows(state);
        });
    });

    if (isClock) {
        moveWindow(state);
    }
});

window.addEventListener('resize', () => {
    windowStates.forEach((state) => {
        clampWindowPosition(state);
        moveWindow(state);
    });
});

const ART_GALLERY_API =
    'https://script.google.com/macros/s/AKfycbwp5e3N3DH-qGsmugTg8xASvsZyL-ElHQUHVtBhU5DNObIOpqb-lMe3vOuwuF_OAiPUvQ/exec';

const ART_MONTHS = [
    'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
    'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'
];

function formatArtDate(art) {
    return `${String(art.dia).padStart(2, '0')} ${ART_MONTHS[art.mes - 1]} ${art.ano}`;
}

function updateArtGallery(artworks) {
    const featured = document.querySelector('.featured-art');
    const featuredImage = document.querySelector('.featured-art-image img');
    const loading = document.querySelector('.featured-loading');
    const date = document.querySelector('.featured-date');
    const grid = document.querySelector('.art-grid');

    if (!featured || !featuredImage || !date || !grid) return;

    if (!Array.isArray(artworks) || artworks.length === 0) {
        if (loading) loading.textContent = 'No images found.';
        date.textContent = 'Indisponible';
        featured.setAttribute('aria-busy', 'false');
        return;
    }

    const latest = artworks[0];

    featured.href = latest.url;
    featuredImage.alt = latest.nome;
    date.textContent = formatArtDate(latest);

    featuredImage.onload = () => {
        featuredImage.style.display = 'block';
        if (loading) loading.style.display = 'none';
        featured.setAttribute('aria-busy', 'false');
    };

    featuredImage.onerror = () => {
        featuredImage.style.display = 'none';
        if (loading) {
            loading.textContent = 'Error finding images.';
            loading.style.display = 'block';
        }
        featured.setAttribute('aria-busy', 'false');
    };

    featuredImage.style.display = 'none';
    if (loading) {
        loading.textContent = 'Loading...';
        loading.style.display = 'block';
    }

    featuredImage.src = latest.url;

    grid.replaceChildren();

    artworks.slice(1, 5).forEach((art) => {
        const link = document.createElement('a');
        link.className = 'art-card';
        link.href = art.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

        const image = document.createElement('img');
        image.src = art.url;
        image.alt = `${art.nome} — ${formatArtDate(art)}`;
        image.loading = 'lazy';

        link.appendChild(image);
        grid.appendChild(link);
    });
}

window.handleArtGalleryData = updateArtGallery;

if (document.querySelector('.art-gallery')) {
    const script = document.createElement('script');
    script.src = `${ART_GALLERY_API}?callback=handleArtGalleryData&_=${Date.now()}`;
    script.onerror = () => {
        const loading = document.querySelector('.featured-loading');
        if (loading) loading.textContent = 'Unnable to load Gallery.';
        console.error('Unnable to load Google Drive.');
    };

    document.head.appendChild(script);
}

const clockTime = document.querySelector('.clock-time');
const clockDate = document.querySelector('.clock-date');

function updateClock() {
    if (!clockTime || !clockDate) return;

    const now = new Date();
    const timezone = 'America/Sao_Paulo';

    clockTime.textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
    }).format(now);

    clockDate.textContent = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    }).format(now).toUpperCase();
}

updateClock();

if (clockTime && clockDate) {
    setInterval(updateClock, 1000);
}

if (clockWidget) {
    const clockState = windowStates.find(
        (state) => state.box === clockWidget
    );

    if (clockState) {
        function resetClockPosition() {
            clockState.x = 0;
            clockState.y = 0;
            clockState.savedBeforePush = null;
            clockWidget.style.transform = 'none';
        }

        resetClockPosition();

        window.addEventListener('resize', () => {
            resetClockPosition();
        });
    }
}
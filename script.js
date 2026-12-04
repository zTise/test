// ========================================
// SIDEBAR
// ========================================

const toggleBtn = document.getElementById('toggle-btn');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');

function toggleMenu() {
    if (!sidebar || !overlay || !toggleBtn) return;
    const isOpen = sidebar.classList.toggle('open');
    overlay.classList.toggle('active', isOpen);
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
}

function closeMenu() {
    if (!sidebar || !overlay || !toggleBtn) return;
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
    toggleBtn.setAttribute('aria-expanded', 'false');
}

if (toggleBtn) {
    toggleBtn.addEventListener('click', toggleMenu);
}

if (overlay) {
    overlay.addEventListener('click', closeMenu);
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeMenu();
    }
});


// ========================================
// JANELAS
// ========================================

let topZIndex = 10;

const windowStates = [];

function rectsOverlap(a, b, margin = 12) {
    return !(
        a.right + margin < b.left ||
        a.left - margin > b.right ||
        a.bottom + margin < b.top ||
        a.top - margin > b.bottom
    );
}

const FOXY_TRIGGER_ATTEMPTS = 5;
const FOXY_REARM_MARGIN = 18; 
let foxyFloorAttempts = 0;
let foxyTriggered = false;
let armedForNextFloorHit = true;

function triggerFoxyJumpscare() {
    if (foxyTriggered) return;
    foxyTriggered = true;

    const existing = document.getElementById('foxy-jumpscare');
    if (existing) existing.remove();

    const overlayEl = document.createElement('div');
    overlayEl.id = 'foxy-jumpscare';
    overlayEl.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.92);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 99999;
        pointer-events: none;
    `;

    const img = document.createElement('img');
    img.src = 'images/foxy.gif';
    img.alt = 'Foxy jumpscare';
    img.style.cssText = `
        width: min(80vw, 640px);
        max-height: 80vh;
        object-fit: contain;
        display: block;
    `;

    overlayEl.appendChild(img);
    document.body.appendChild(overlayEl);

    setTimeout(() => {
        overlayEl.remove();
    }, 500);
}

function registerFloorAttempt() {
    if (foxyTriggered || !armedForNextFloorHit) return;
    armedForNextFloorHit = false;
    foxyFloorAttempts += 1;

    if (foxyFloorAttempts >= FOXY_TRIGGER_ATTEMPTS) {
        triggerFoxyJumpscare();
    }
}

function clampWindowPosition(state, countFloorAttempt = false) {
    const rect = state.box.getBoundingClientRect();
    const margin = 56; // folga em relação às bordas da tela

    // Limite horizontal
    const minLeft = margin;
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const clampedLeft = Math.min(Math.max(rect.left, minLeft), maxLeft);
    state.x += clampedLeft - rect.left;

    // Limite vertical
    const minTop = margin;
    const maxTop = Math.max(minTop, window.innerHeight - rect.height - margin);
    let clampedTop = rect.top;

    if (clampedTop > maxTop) {
        clampedTop = maxTop;
        if (countFloorAttempt) {
            registerFloorAttempt();
        }
    } else {
        if (countFloorAttempt && clampedTop < maxTop - FOXY_REARM_MARGIN) {
            armedForNextFloorHit = true;
        }
        if (clampedTop < minTop) {
            clampedTop = minTop;
        }
    }

    state.y += clampedTop - rect.top;
}

function pushOverlappingWindows(activeState) {
    if (window.innerWidth <= 700) return;

    const activeBox = activeState.box;
    const activeRect = activeBox.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    windowStates.forEach((otherState) => {
        if (otherState === activeState) return;
        const otherBox = otherState.box;
        if (otherBox.classList.contains('closed')) return;

        const otherRect = otherBox.getBoundingClientRect();
        if (!rectsOverlap(activeRect, otherRect)) return;

        if (otherState.savedBeforePush === null) {
            otherState.savedBeforePush = {
                x: otherState.x,
                y: otherState.y
            };
        }

        const gap = 16;
        const candidates = [
            { dx: (activeRect.right + gap) - otherRect.left, dy: 0 },
            { dx: 0, dy: (activeRect.bottom + gap) - otherRect.top },
            { dx: (activeRect.left - gap) - otherRect.right, dy: 0 },
            { dx: 0, dy: (activeRect.top - gap) - otherRect.bottom }
        ];

        let bestMove = null;
        let bestDistance = Infinity;

        candidates.forEach(({ dx, dy }) => {
            const nextLeft = otherRect.left + dx;
            const nextRight = otherRect.right + dx;
            const nextTop = otherRect.top + dy;
            const nextBottom = otherRect.bottom + dy;

            const fitsHorizontally = nextLeft >= 12 && nextRight <= vw - 12;
            const fitsVertically = nextTop >= 12 && nextBottom <= vh - 12;

            if (fitsHorizontally && fitsVertically) {
                const dist = Math.hypot(dx, dy);
                if (dist < bestDistance) {
                    bestDistance = dist;
                    bestMove = { dx, dy };
                }
            }
        });

        if (!bestMove) {
            candidates.forEach(({ dx, dy }) => {
                const dist = Math.hypot(dx, dy);
                if (dist < bestDistance) {
                    bestDistance = dist;
                    bestMove = { dx, dy };
                }
            });
        }

        if (bestMove) {
            otherState.x += bestMove.dx;
            otherState.y += bestMove.dy;
            otherBox.style.transition = 'transform 0.2s ease';
            otherBox.style.transform = `translate(${otherState.x}px, ${otherState.y}px)`;

            requestAnimationFrame(() => {
                clampWindowPosition(otherState, false);
                otherBox.style.transform = `translate(${otherState.x}px, ${otherState.y}px)`;
            });

            setTimeout(() => {
                otherBox.style.transition = '';
            }, 210);
        }
    });
}

function releasePushedWindows(activeState) {
    const activeRect = activeState.box.getBoundingClientRect();

    windowStates.forEach((otherState) => {
        if (otherState === activeState || !otherState.savedBeforePush) return;

        const restoredRect = {
            left: otherState.box.getBoundingClientRect().left + (otherState.savedBeforePush.x - otherState.x),
            right: otherState.box.getBoundingClientRect().right + (otherState.savedBeforePush.x - otherState.x),
            top: otherState.box.getBoundingClientRect().top + (otherState.savedBeforePush.y - otherState.y),
            bottom: otherState.box.getBoundingClientRect().bottom + (otherState.savedBeforePush.y - otherState.y)
        };

        if (!rectsOverlap(activeRect, restoredRect)) {
            otherState.x = otherState.savedBeforePush.x;
            otherState.y = otherState.savedBeforePush.y;
            otherState.savedBeforePush = null;
            otherBox.style.transition = 'transform 0.2s ease';
            otherState.box.style.transform = `translate(${otherState.x}px, ${otherState.y}px)`;
            setTimeout(() => {
                otherBox.style.transition = '';
            }, 210);
        }
    });
}

document.querySelectorAll('.box').forEach((box) => {
    const header = box.querySelector('.box-header');
    const minBtn = box.querySelector('.btn-min');

    if (!header) return;

    const state = {
        box,
        x: 0,
        y: 0,
        savedBeforePush: null
    };
    windowStates.push(state);

    // Traz a janela clicada para frente
    box.addEventListener('mousedown', () => {
        topZIndex++;
        box.style.position = 'relative';
        box.style.zIndex = topZIndex;
    });

    if (minBtn) {
        minBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            box.classList.toggle('minimized');
            const isMin = box.classList.contains('minimized');
            minBtn.textContent = isMin ? '□' : '_';
            minBtn.title = isMin ? 'Expandir' : 'Minimizar';

            requestAnimationFrame(() => {
                clampWindowPosition(state, false);
                box.style.transform = `translate(${state.x}px, ${state.y}px)`;

                if (isMin) {
                    releasePushedWindows(state);
                } else {
                    pushOverlappingWindows(state);
                }
            });
        });
    }

    let isDragging = false;
    let startX = 0;
    let startY = 0;

    header.addEventListener('mousedown', (e) => {
        if (window.innerWidth <= 700) return;
        if (e.target.closest('.win-btn')) return;

        isDragging = true;
        state.savedBeforePush = null;
        startX = e.clientX - state.x;
        startY = e.clientY - state.y;
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;

        state.x = e.clientX - startX;
        state.y = e.clientY - startY;
        box.style.transform = `translate(${state.x}px, ${state.y}px)`;

        clampWindowPosition(state, true);
        box.style.transform = `translate(${state.x}px, ${state.y}px)`;
    });

    window.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        pushOverlappingWindows(state);
        releasePushedWindows(state);
    });

    // Duplo clique na barra devolve a janela ao lugar original
    header.addEventListener('dblclick', (e) => {
        if (e.target.closest('.win-btn')) return;
        state.x = 0;
        state.y = 0;
        state.savedBeforePush = null;
        box.style.transform = 'translate(0px, 0px)';
        requestAnimationFrame(() => {
            releasePushedWindows(state);
        });
    });
});


// ========================================
// DESTACAR LINK
// ========================================

(function highlightActiveNav() {
    const navLinks = document.querySelectorAll('.top-nav a');
    if (!navLinks.length) return;

    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const lastSegment = cleanPath.split('/').pop();
    const currentPage = lastSegment && lastSegment.includes('.') ? lastSegment : 'index.html';

    navLinks.forEach((link) => {
        const rawHref = (link.getAttribute('href') || '').split('?')[0].split('#')[0];
        const linkPage = rawHref.split('/').pop() || 'index.html';
        link.classList.toggle('active', linkPage === currentPage);
    });
})();
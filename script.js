// ========================================
// MENU LATERAL (SIDEBAR)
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
// JANELAS: MINIMIZAR, FOCO, ARRASTAR E DESVIAR
// ========================================

let topZIndex = 10;

// Guarda o estado e a posicao de cada janela
const windowStates = [];

function rectsOverlap(a, b, margin = 12) {
    return !(
        a.right + margin < b.left ||
        a.left - margin > b.right ||
        a.bottom + margin < b.top ||
        a.top - margin > b.bottom
    );
}

// Move outras janelas para um espaco disponivel ao redor da janela ativa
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

        // Salva a posicao antes de ser empurrada, caso voce queira restaurar depois
        if (otherState.savedBeforePush === null) {
            otherState.savedBeforePush = {
                x: otherState.x,
                y: otherState.y
            };
        }

        const gap = 16;
        // Candidatos de deslocamento (dx, dy) para tirar a janela de cima da ativa
        const candidates = [
            // Para a direita
            { dx: (activeRect.right + gap) - otherRect.left, dy: 0 },
            // Para baixo
            { dx: 0, dy: (activeRect.bottom + gap) - otherRect.top },
            // Para a esquerda
            { dx: (activeRect.left - gap) - otherRect.right, dy: 0 },
            // Para cima
            { dx: 0, dy: (activeRect.top - gap) - otherRect.bottom }
        ];

        // Escolhe o movimento menor que ainda mantem a janela dentro da tela
        let bestMove = null;
        let bestDistance = Infinity;

        candidates.forEach(({ dx, dy }) => {
            const nextLeft = otherRect.left + dx;
            const nextRight = otherRect.right + dx;
            const nextTop = otherRect.top + dy;
            const nextBottom = otherRect.bottom + dy;

            const fitsHorizontally = nextLeft >= 10 && nextRight <= vw - 10;
            const fitsVertically = nextTop >= 10 && nextBottom <= vh - 10;

            if (fitsHorizontally || fitsVertically) {
                const dist = Math.hypot(dx, dy);
                if (dist < bestDistance) {
                    bestDistance = dist;
                    bestMove = { dx, dy };
                }
            }
        });

        // Se nenhum couber perfeitamente na viewport, usa o menor deslocamento possivel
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
            setTimeout(() => {
                otherBox.style.transition = '';
            }, 210);
        }
    });
}

// Devolve janelas empurradas quando a janela ativa e minimizada ou movida para longe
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
            otherState.box.style.transition = 'transform 0.2s ease';
            otherState.box.style.transform = `translate(${otherState.x}px, ${otherState.y}px)`;
            setTimeout(() => {
                otherState.box.style.transition = '';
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

            // Espera o navegador atualizar o tamanho da caixa e ajusta as outras
            requestAnimationFrame(() => {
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
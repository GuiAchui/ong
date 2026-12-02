document.addEventListener('DOMContentLoaded', () => {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const opened = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(opened));
      toggle.textContent = opened ? '×' : '☰';
    });
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = '☰';
    }));
  }
  const copyButton = document.getElementById('copyPix');
  if (copyButton) {
    copyButton.addEventListener('click', async () => {
      const key = document.getElementById('pixKey').textContent.trim();
      const feedback = document.getElementById('copyFeedback');
      try {
        await navigator.clipboard.writeText(key);
        feedback.textContent = 'Chave PIX copiada!';
        copyButton.textContent = 'Copiado!';
      } catch {
        feedback.textContent = 'Não foi possível copiar automaticamente. Selecione a chave acima.';
      }
    });
  }
});
/* =========================================================
   ANIMAÇÃO TIPO OUTDOOR (LETREIRO) NA FAIXA VERDE DO TOPO
   ========================================================= */
(function () {
    function iniciarLetreiroTopo() {
        // 1. Localiza automaticamente a faixa verde pelo texto dela
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
        let alvoTexto = null;
        let node;

        while ((node = walker.nextNode())) {
            if (node.nodeValue && node.nodeValue.includes('Cuidado, acolhimento')) {
                alvoTexto = node.parentElement;
                break;
            }
        }

        if (!alvoTexto) return;

        // 2. Sobe na estrutura até pegar a faixa verde inteira (de ponta a ponta da tela)
        let faixaTopo = alvoTexto;
        while (
            faixaTopo.parentElement &&
            faixaTopo.parentElement.tagName !== 'BODY' &&
            faixaTopo.parentElement.getBoundingClientRect().height <= 75
        ) {
            faixaTopo = faixaTopo.parentElement;
        }

        // 3. Captura os textos originais da faixa
        const textos = [];
        const textWalker = document.createTreeWalker(faixaTopo, NodeFilter.SHOW_TEXT, null, false);
        let tNode;
        while ((tNode = textWalker.nextNode())) {
            const limpo = tNode.nodeValue.trim();
            if (limpo && !textos.includes(limpo)) {
                textos.push(limpo);
            }
        }

        if (!textos.length) return;

        // 4. Injeta o CSS da animação automaticamente
        if (!document.getElementById('estilo-letreiro-topo')) {
            const style = document.createElement('style');
            style.id = 'estilo-letreiro-topo';
            style.textContent = `
                .faixa-outdoor-ativa {
                    overflow: hidden !important;
                    white-space: nowrap !important;
                    display: flex !important;
                    align-items: center !important;
                    padding-left: 0 !important;
                    padding-right: 0 !important;
                }
                .faixa-outdoor-trilho {
                    display: inline-flex !important;
                    align-items: center !important;
                    width: max-content !important;
                    animation: rolarOutdoorTopo 28s linear infinite !important;
                    will-change: transform;
                }
                .faixa-outdoor-ativa:hover .faixa-outdoor-trilho {
                    animation-play-state: paused !important;
                }
                .faixa-outdoor-item {
                    display: inline-flex !important;
                    align-items: center !important;
                    letter-spacing: 0.3px;
                }
                .faixa-outdoor-separador {
                    margin: 0 32px !important;
                    color: #fbc02d !important;
                    font-size: 0.85em !important;
                }
                @keyframes rolarOutdoorTopo {
                    0% {
                        transform: translate3d(0, 0, 0);
                    }
                    100% {
                        transform: translate3d(-50%, 0, 0);
                    }
                }
            `;
            document.head.appendChild(style);
        }

        // 5. Monta o letreiro contínuo (looping infinito sem cortes)
        const blocoFrases = textos
            .map((txt) => `<span class="faixa-outdoor-item">${txt}<span class="faixa-outdoor-separador">✦</span></span>`)
            .join('');

        const metade = blocoFrases.repeat(4);

        faixaTopo.classList.add('faixa-outdoor-ativa');
        faixaTopo.innerHTML = `<div class="faixa-outdoor-trilho">${metade}${metade}</div>`;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', iniciarLetreiroTopo);
    } else {
        iniciarLetreiroTopo();
    }
})();
/* ===== TEMPOS DA INTRO (em milissegundos) ===== */
const TEMPO_POR_LETRA = 20;       // média por tecla, só nos comandos (linhas com $)
const VARIACAO_TECLA = 0.45;      // 0 = ritmo de máquina; 0.45 = cada tecla varia até 45%
const PAUSA_ENTRE_LINHAS = 100;   // as respostas aparecem inteiras, uma a cada 100 ms
const PAUSA_COMANDO = 400;        // depois de digitar um comando, antes da primeira resposta
const PAUSA_FINAL = 2200;         // duração do travamento: da última linha até o lobo
const TEMPO_LOBO = 5500;          // previsão; quando o lobo começa, vale o DURACAO de lobo.js
const INICIO_BOTE = 4000;         // o glitch vermelho só fica forte a partir daqui (T.bote em lobo.js)
const TEMPO_ESTABILIZAR = 400;    // o site entra com glitch e se acerta neste tempo
const ESPERA_INICIAL = 300;       // chiado antes da primeira letra
const FOLGA_SEGURANCA = 3000;     // o limite de segurança é a intro inteira + esta folga

(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Intro ---------- */
  // Só os comandos (linhas com $) são digitados; as respostas aparecem de uma vez.
  // Tudo é ficção com valores fixos: nada vem do visitante.
  const TEXTOS = [
    '[    0.000000] MatheusOS boot sequence initiated',
    '[    0.041233] mounting /dev/osint ... ok',
    '[    0.183992] loading modules: python, ai_agents, fraud_radar ... ok',
    '[    0.402881] network interface eth0 up ... ok',
    '[    0.531337] honeypot listening on port 31337 ... ok',
    'WARNING: unknown host 10.13.3.7 is watching you',
    'intruder@kali:~$ nmap -sV matheus.local',
    '  31337/tcp open  elite',
    'intruder@kali:~$ sherlock matheus',
    '  searching username across social networks ...',
    'intruder@kali:~$ tshark -i eth0',
    '  capturing packets ...',
    'intruder@kali:~$ sudo su',
    'intruder is not in the sudoers file. This incident will be reported.',
    'matheus@MatheusOS:~$ ./hunt_intruder.sh',
    '[*] honeypot triggered ...... done',
    '[*] deploying ai agents ..... done',
    '[*] redirecting to 127.0.0.1  done',
    '[*] connection terminated ... done',
    "there's no place like 127.0.0.1. welcome, visitor.",
  ];

  // Pseudoaleatório fixo por posição: o desenho não pisca entre quadros.
  const acaso = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  // Tudo abaixo é calculado a partir das constantes do topo do arquivo.
  // teclas[n] é o momento em que a letra n aparece.
  let relogio = ESPERA_INICIAL;
  let doInvasor = false; // do prompt dele até o próximo prompt meu
  const LINHAS = TEXTOS.map((texto, l) => {
    const inicio = relogio;
    if (texto.startsWith('intruder@')) doInvasor = true;
    if (texto.startsWith('matheus@')) doInvasor = false;
    const comando = texto.includes('$ ');
    const teclas = [...texto].map((_, n) => {
      if (comando) relogio += TEMPO_POR_LETRA * (1 + (acaso(n + 1, l + 5) * 2 - 1) * VARIACAO_TECLA);
      return relogio;
    });
    relogio += comando ? PAUSA_COMANDO : PAUSA_ENTRE_LINHAS;
    return { texto, inicio, teclas, invasor: doInvasor };
  });
  const CENA = relogio - PAUSA_ENTRE_LINHAS + PAUSA_FINAL;
  const FIM = CENA + TEMPO_LOBO;

  const rampa = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  // Força do glitch, de 0 a 1, contada desde que o lobo aparece: fraca enquanto os
  // olhos surgem, forte só no bote e um pouco menor depois dele.
  const forcaDoGlitch = (ms) => 0.1 * rampa(ms, 0, 400)
    + 0.9 * rampa(ms, INICIO_BOTE, INICIO_BOTE + 150) - 0.35 * rampa(ms, INICIO_BOTE + 500, INICIO_BOTE + 1100);

  // Travamento: começa junto com a última linha e cresce até o lobo aparecer.
  const TRAVA = LINHAS[LINHAS.length - 1].inicio;
  const FRASE_INTACTA = CENA - 220; // até aqui a frase final não é corrompida
  const forcaDaTrava = (t) => (t > CENA ? 0 : rampa(t, TRAVA, CENA) ** 1.5);
  // [mensagem, momento dentro do travamento (0 a 1), aparece depois de qual linha]
  const ERROS = [
    ['intruder process crashed', 0.25, 15],
    ['segmentation fault (core dumped)', 0.48, 17],
    ['kernel panic - not syncing: intruder', 0.7, 18],
  ];

  // Glitch vermelho por cima do lobo (o desenho dele fica em lobo.js): duas cópias em
  // vermelho e algumas faixas deslocadas. O CSS soma esta camada à de baixo (screen),
  // então ela só acrescenta luz e nunca esconde o lobo. Meia resolução, para pesar pouco.
  function criarGlitch(cena, tela) {
    const saida = tela.getContext('2d');
    const tinta = document.createElement('canvas').getContext('2d');
    let ultimo = -Infinity;
    return (ms) => {
      if (ms - ultimo < 75) return; // metade do ritmo do lobo: sobra fôlego para ele
      ultimo = ms;
      const L = Math.ceil(cena.width / 2), A = Math.ceil(cena.height / 2);
      [tela, tinta.canvas].forEach((c) => {
        if (c.width !== L || c.height !== A) { c.width = L; c.height = A; }
      });
      const forca = forcaDoGlitch(ms);
      const passo = Math.floor(ms / 110);
      tinta.globalCompositeOperation = 'copy';
      tinta.drawImage(cena, 0, 0, L, A);
      tinta.globalCompositeOperation = 'multiply';
      tinta.fillStyle = '#ff1a30';
      tinta.fillRect(0, 0, L, A);

      saida.clearRect(0, 0, L, A);
      saida.globalCompositeOperation = 'lighter';
      const separa = L * (0.002 + 0.022 * forca * (0.6 + 0.4 * acaso(passo, 17)));
      saida.globalAlpha = 0.12 + 0.33 * forca;
      [-separa, separa].forEach((dx) => saida.drawImage(tinta.canvas, dx, 0));
      saida.globalAlpha = 0.2 + 0.6 * forca;
      for (let y = 0, i = 0; y < A; i++) {
        const fatia = Math.min(A - y, Math.ceil(A * (0.015 + 0.06 * acaso(i, passo + 3))));
        if (acaso(i, passo + 40) < 0.06 + 0.4 * forca) {
          const dx = (acaso(i, passo + 80) - 0.5) * forca * L * 0.3;
          saida.drawImage(tinta.canvas, 0, y, L, fatia, dx, y, L, fatia);
        }
        y += fatia;
      }
    };
  }

  // Chuvisco: sempre bem leve, com chiados curtos na abertura e na troca de cena.
  // Com o lobo ele fica vermelho e acompanha a força do glitch.
  // A força sobe e desce de forma contínua e o brilho médio fica baixo, sem flash.
  const forcaDoRuido = (t) => {
    const abertura = 1 - rampa(t, 120, 420);
    const troca = Math.min(rampa(t, CENA - 180, CENA), 1 - rampa(t, CENA + 80, CENA + 380));
    return 0.07 + 0.36 * Math.max(abertura, troca, 0.45 * forcaDaTrava(t), t > CENA ? 0.4 * forcaDoGlitch(t - CENA) : 0);
  };

  function criarRuido(canvas) {
    const lado = 256;
    const [verde, vermelho] = [[0.6, 1, 0.7], [1, 0.12, 0.16]].map((tom) => {
      const grao = document.createElement('canvas');
      grao.width = lado;
      grao.height = lado;
      const g = grao.getContext('2d');
      const img = g.createImageData(lado, lado);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data.set([v * tom[0], v * tom[1], v * tom[2], 255], i);
      }
      g.putImageData(img, 0, 0);
      return grao;
    });

    const L = canvas.width = Math.ceil(canvas.clientWidth / 2);
    const A = canvas.height = Math.ceil(canvas.clientHeight / 2);
    const ctx = canvas.getContext('2d');
    let ultimo = -Infinity;
    return (t) => {
      if (t - ultimo < 50) return;
      ultimo = t;
      const forca = forcaDoRuido(t);
      const chiado = (forca - 0.07) / 0.36;
      const dx = Math.random() * lado;
      const dy = Math.random() * lado;
      const largura = lado * (1 + chiado * 2); // no chiado, o grão estica em riscos
      ctx.clearRect(0, 0, L, A);
      ctx.globalAlpha = forca;
      for (let x = -dx; x < L; x += largura) {
        for (let y = -dy; y < A; y += lado) ctx.drawImage(t < CENA ? verde : vermelho, x, y, largura, lado);
      }
    };
  }

  // Glitch na entrada do site: filtro SVG só na parte visível da página,
  // que perde força até sumir. "aoTerminar" roda quando a página está estável.
  function estabilizarSite(chuvisco, aoTerminar) {
    const topo = scrollY;
    const altura = innerHeight;
    const sobra = 90; // evita bordas vazias quando as faixas se deslocam
    const N = 9;
    const caixa = document.createElement('div');
    caixa.innerHTML = `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true">
        <filter id="glitch" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"
          x="${-sobra}" y="${topo}" width="${document.body.clientWidth + sobra * 2}" height="${altura}">
          <feFlood flood-color="#0b0b0d" result="fundo" />
          <feMerge result="pagina"><feMergeNode in="fundo" /><feMergeNode in="SourceGraphic" /></feMerge>
          <feFlood flood-color="rgb(128,128,128)" result="parado" />
          ${Array.from({ length: N }, (_, i) => `<feFlood data-faixa x="${-sobra}" y="${topo}" width="100%" height="1" result="f${i}" />`).join('')}
          <feMerge result="faixas"><feMergeNode in="parado" />${Array.from({ length: N }, (_, i) => `<feMergeNode in="f${i}" />`).join('')}</feMerge>
          <feDisplacementMap in="pagina" in2="faixas" xChannelSelector="R" yChannelSelector="G" result="torta" />
          <feColorMatrix in="torta" result="tinta" />
          <feOffset in="tinta" data-lado="-1" result="esquerda" />
          <feOffset in="tinta" data-lado="1" result="direita" />
          <feBlend in="esquerda" in2="direita" mode="multiply" result="sombras" />
          <feBlend in="torta" in2="sombras" mode="multiply" />
        </filter>
      </svg>`;
    const svg = caixa.firstElementChild;
    const faixas = svg.querySelectorAll('[data-faixa]');
    let ultimoPasso = -1;
    const desloca = svg.querySelector('feDisplacementMap');
    const lados = svg.querySelectorAll('feOffset');
    const tinta = svg.querySelector('feColorMatrix');
    document.body.append(svg);
    document.body.style.filter = 'url(#glitch)';

    const inicio = performance.now();
    let fim = false;
    function terminar() {
      if (fim) return;
      fim = true;
      document.body.style.filter = '';
      svg.remove();
      aoTerminar();
    }
    (function quadro() {
      if (fim) return;
      const t = performance.now() - inicio;
      const forca = (1 - rampa(t, 0, TEMPO_ESTABILIZAR)) ** 1.5;
      const passo = Math.floor(t / 110);
      if (passo !== ultimoPasso) {
        ultimoPasso = passo;
        faixas.forEach((f, i) => {
          f.setAttribute('y', topo + altura * (i + acaso(i, passo + 11) * 0.6) / N);
          f.setAttribute('height', altura * (0.012 + 0.05 * acaso(i, passo + 23)));
          // O vermelho da faixa diz para que lado ela vai (128 = parada)
          f.setAttribute('flood-color', `rgb(${Math.round(255 * acaso(i, passo + 37))},128,128)`);
        });
      }
      desloca.setAttribute('scale', forca * Math.min(160, innerWidth * 0.3));
      lados.forEach((o) => o.setAttribute('dx', o.dataset.lado * forca * 9));
      // Só o que é escuro ganha sombra vermelha; o papel claro não muda de cor
      const a = 1.15 * forca;
      const linha = `${0.3 * a} ${0.5 * a} ${0.2 * a} 0 ${1 - 0.87 * a}`;
      tinta.setAttribute('values', `0 0 0 0 1  ${linha}  ${linha}  0 0 0 1 0`);
      chuvisco.style.opacity = forca;
      if (t >= TEMPO_ESTABILIZAR) terminar();
      else requestAnimationFrame(quadro);
    })();
    setTimeout(terminar, TEMPO_ESTABILIZAR + 100); // se a aba estiver parada
  }

  function iniciarIntro() {
    const intro = $('intro');
    const texto = $('intro-texto');
    const cursor = document.createElement('span');
    const falta = document.createElement('span');
    cursor.className = 'intro-cursor';
    falta.className = 'intro-falta';
    texto.append(cursor, falta);

    let atual = -1;
    let digitado; // texto já digitado da linha atual
    const naTela = []; // [elemento, nó de texto, texto original] de cada linha
    function digitar(t) {
      while (atual + 1 < LINHAS.length && t >= LINHAS[atual + 1].inicio) {
        if (digitado) digitado.data = LINHAS[atual].texto + '\n';
        const linha = document.createElement('span');
        if (LINHAS[++atual].invasor) linha.className = 'intro-invasor';
        digitado = document.createTextNode('');
        linha.append(digitado, cursor, falta);
        texto.append(linha);
        naTela.push([linha, digitado, LINHAS[atual].texto + '\n']);
      }
      if (atual < 0) return;
      const { texto: frase, teclas } = LINHAS[atual];
      const letras = teclas.filter((quando) => t >= quando).length;
      // O que falta digitar já ocupa o lugar, invisível: nenhuma palavra pula de linha
      if (digitado.data.length !== letras) digitado.data = frase.slice(0, letras);
      if (falta.textContent.length !== frase.length - letras) falta.textContent = frase.slice(letras);
    }
    const resto = [...document.body.children].filter((el) => el !== intro);
    const inicio = performance.now();
    window.introAtiva = true;
    const ruido = criarRuido($('intro-ruido'));
    let lobo = null;
    let glitch = null;
    let acabou = false;

    resto.forEach((el) => { el.inert = true; });
    intro.focus({ preventScroll: true });

    // Tremidas, linhas deslocadas, letras corrompidas e erros, cada vez mais fortes.
    // Só mexe em posição e letras, a cada 90 ms: o brilho da tela não pisca.
    let passoDaTrava = -1;
    let errosNaTela = 0;
    function travar(t) {
      const passo = Math.floor((t - TRAVA) / 90);
      if (t < TRAVA || t >= CENA || passo === passoDaTrava || menosMovimento.matches) return;
      passoDaTrava = passo;
      const forca = forcaDaTrava(t);
      const caiu = t >= FRASE_INTACTA;

      while (errosNaTela < ERROS.length && rampa(t, TRAVA, CENA) >= ERROS[errosNaTela][1]) {
        const [mensagem, , depois] = ERROS[errosNaTela++];
        const linha = document.createElement('span');
        linha.className = 'intro-erro';
        linha.textContent = mensagem + '\n';
        naTela[depois][0].after(linha);
      }

      const treme = acaso(passo, 3) < 0.35 + 0.65 * forca ? 1 + 7 * forca : 0;
      texto.style.transform = `translate(${(acaso(passo, 5) - 0.5) * 2 * treme}px, ${(acaso(passo, 7) - 0.5) * treme}px)`;

      [...texto.querySelectorAll('.intro-erro')].forEach((linha, i) => {
        linha.style.left = `${(acaso(i + 40, passo) - 0.5) * 24 * forca}px`;
      });
      naTela.forEach(([linha, no, original], l) => {
        const ultima = l === LINHAS.length - 1;
        if (ultima && !caiu) return; // a frase final só treme junto com a tela
        const solta = acaso(l + 1, passo + 11) < 0.1 + 0.6 * forca;
        linha.style.left = solta ? `${(acaso(l + 1, passo + 29) - 0.5) * 2 * (4 + 50 * forca)}px` : '';
        // Troca só letras e números, para as quebras de linha não mudarem
        const chance = ultima ? 0.45 : 0.02 + 0.3 * forca ** 2;
        no.data = original.replace(/[a-z0-9]/gi, (letra, n) => (
          acaso(n + l * 90, passo + 53) < chance ? '#@&*=+<>01'[Math.floor(acaso(n, passo + l) * 10)] : letra
        )).slice(0, ultima ? -1 : undefined);
      });
    }

    function encerrar() {
      if (acabou) return;
      acabou = true;
      // Vista ou pulada: recarregar nesta sessão vai direto para o site (ver index.html)
      try { sessionStorage.setItem('intro-vista', '1'); } catch { /* sem armazenamento, ela toca sempre */ }
      clearTimeout(limite);
      if (lobo) lobo.parar();
      document.removeEventListener('keydown', encerrar);
      resto.forEach((el) => { el.inert = false; });
      raiz.classList.add('intro-saindo');
      // Fora do body, o chuvisco não é afetado pelo filtro aplicado nele
      raiz.append(intro);
      estabilizarSite(intro, () => {
        raiz.classList.remove('com-intro', 'intro-saindo');
        intro.remove();
      });
    }

    function desenhar() {
      if (acabou) return;
      const t = performance.now() - inicio;
      digitar(t);
      travar(t);
      if (t >= CENA) {
        if (!lobo) {
          if (typeof Lobo === 'undefined') { encerrar(); return; } // lobo.js não carregou
          lobo = Lobo($('intro-cena'));
          lobo.iniciar();
          glitch = criarGlitch($('intro-cena'), $('intro-glitch'));
          marcarFim(CENA + lobo.DURACAO * 1000);
        }
        glitch(t - CENA);
        if (t > CENA + 200) texto.style.visibility = 'hidden';
      }
      ruido(t);
      requestAnimationFrame(desenhar);
    }

    // Hora do corte e limite de segurança, os dois contados do começo da intro
    let limite, seguranca;
    function marcarFim(fim) {
      clearTimeout(limite);
      clearTimeout(seguranca);
      const resta = fim - (performance.now() - inicio);
      limite = setTimeout(encerrar, resta);
      seguranca = setTimeout(() => raiz.classList.remove('com-intro', 'intro-saindo'), resta + TEMPO_ESTABILIZAR + FOLGA_SEGURANCA);
    }
    // Troca o limite curto do index.html (script que não carregou) por um que cobre a intro inteira
    clearTimeout(window.introLimite);
    marcarFim(FIM);
    intro.addEventListener('click', encerrar);
    document.addEventListener('keydown', encerrar);
    requestAnimationFrame(desenhar);
  }

  if (raiz.classList.contains('com-intro')) iniciarIntro();
  else $('intro').remove();

  /* ---------- Fio do mural ---------- */
  // Liga os alfinetes. Entre fichas da mesma fileira o fio passa na frente; de uma
  // fileira para outra, por trás, para não cobrir texto. No celular ele não existe (CSS).
  const mural = $('mural');
  const SAG = 26;              // quanto o fio cede no meio, em pixels
  const ALTURA_DO_TRACO = 0.7; // o fio é desenhado até esta altura da janela (0 a 1)
  const ROLAGEM_MINIMA = 150;  // pixels de rolagem para desenhar um trecho
  let trechos = [];

  const svg = (nome, atributos) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', nome);
    Object.entries(atributos).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  };

  function montarFio() {
    const camadas = { frente: $('fio-frente'), atras: $('fio-atras') };
    Object.values(camadas).forEach((c) => c.replaceChildren());
    trechos = [];
    if (getComputedStyle(camadas.frente).display === 'none') return;

    // offset* ignora a rotação das fichas, que giram em torno do próprio alfinete
    const fileiras = [];
    let direita = Infinity;
    mural.querySelectorAll('.caso, .em-revisao:not([hidden])').forEach((el) => {
      if (el.offsetLeft < direita) fileiras.push([]);
      direita = el.offsetLeft + el.offsetWidth;
      fileiras[fileiras.length - 1].push({ x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop });
    });

    let anterior = null;
    let fim = 0;
    fileiras.forEach((fileira) => {
      // Vai e volta: cada fileira começa pela ponta mais próxima do último alfinete
      const ultima = fileira[fileira.length - 1];
      if (anterior && Math.abs(ultima.x - anterior.x) <= Math.abs(fileira[0].x - anterior.x) + 1) fileira.reverse();
      fileira.forEach((p, i) => {
        if (anterior) {
          const d = `M${anterior.x},${anterior.y} Q${(anterior.x + p.x) / 2},${(anterior.y + p.y) / 2 + SAG} ${p.x},${p.y}`;
          const camada = i ? camadas.frente : camadas.atras;
          const partes = ['sombra', 'linha'].map((classe) => svg('path', { d, class: classe, pathLength: 1 }));
          camada.append(...partes);
          const inicio = Math.max(fim, anterior.y);
          fim = Math.max(inicio + ROLAGEM_MINIMA, p.y);
          trechos.push({ partes, inicio, fim });
        }
        anterior = p;
      });
    });
    fileiras.flat().forEach((p) => camadas.frente.append(svg('circle', { cx: p.x, cy: p.y, r: 4 })));
    desenharFio();
  }

  function desenharFio() {
    const y = innerHeight * ALTURA_DO_TRACO - mural.getBoundingClientRect().top;
    trechos.forEach(({ partes, inicio, fim }) => {
      const feito = menosMovimento.matches ? 1 : rampa(y, inicio, fim);
      partes.forEach((el) => { el.style.strokeDashoffset = 1 - feito; });
    });
  }

  let quadroPedido = false;
  addEventListener('scroll', () => {
    if (quadroPedido || !trechos.length) return;
    quadroPedido = true;
    requestAnimationFrame(() => { quadroPedido = false; desenharFio(); });
  }, { passive: true });
  menosMovimento.addEventListener('change', desenharFio);

  /* ---------- Arquivo do caso ---------- */
  const pasta = $('pasta');
  const casos = [...document.querySelectorAll('[data-caso]')];
  const doisDigitos = (n) => String(n).padStart(2, '0');
  // Projetos têm contagem própria: CASE FILE 01/04, 02/04...
  const fichasDeProjeto = casos.filter((caso) => caso.matches('[data-projeto]'));
  const numero = (caso) => {
    const lista = fichasDeProjeto.includes(caso) ? fichasDeProjeto : casos;
    return doisDigitos(lista.indexOf(caso) + 1);
  };
  const rotulo = (caso) => (fichasDeProjeto.includes(caso)
    ? `CASE FILE ${numero(caso)}/${doisDigitos(fichasDeProjeto.length)}`
    : `Arquivo do caso ${numero(caso)}`);
  fichasDeProjeto.forEach((caso) => {
    const p = document.createElement('p');
    p.className = 'case-file';
    p.textContent = rotulo(caso);
    caso.prepend(p);
  });

  casos.forEach((caso) => {
    const detalhes = caso.querySelector('.detalhes');
    const botao = caso.querySelector('.abrir');
    detalhes.hidden = true; // sem JavaScript, os detalhes ficam visíveis na ficha
    botao.addEventListener('click', () => {
      $('pasta-aba').textContent = rotulo(caso);
      $('pasta-titulo').textContent = botao.textContent;
      $('pasta-corpo').replaceChildren(...detalhes.cloneNode(true).childNodes);
      // Trava a rolagem do fundo sem a página pular quando a barra some
      document.body.style.paddingRight = `${innerWidth - raiz.clientWidth}px`;
      raiz.style.overflow = 'hidden';
      pasta.showModal();
      pasta.scrollTop = 0;
      $('pasta-titulo').focus({ preventScroll: true });
    });
  });
  $('pasta-fechar').addEventListener('click', () => pasta.close());
  pasta.addEventListener('click', (e) => { if (e.target === pasta) pasta.close(); });
  pasta.addEventListener('close', () => {
    raiz.style.overflow = '';
    document.body.style.paddingRight = '';
  });
  new ResizeObserver(montarFio).observe(mural);

  /* ---------- Console ---------- */
  // Tudo aqui é simulado: os "arquivos" são lidos da própria página e nada é executado.
  // O que o visitante digita só entra na tela com textContent, nunca como HTML.
  const saida = $('console-saida');
  const entrada = $('console-entrada');
  const USUARIO = 'visitante';
  const CASA = `/home/${USUARIO}`;
  const LOBO = `
        :.                                  .-
        =+-                                -+=
        +===:                            :===+
       .+=:-==:                        .==-:=+.
       .+-:::=+=.                    .-+=:::-+:
       :+-::::-=+-                  -+=-::::-+-
       -+-:::::-++=-::..      ..::-=++-:::::-+=
       =+-:-==++++++++++++==++++++++++++==-:-+=
       +++++++++++++++++++oo+++++++++++++++++++
      =++++@@@@@+++++@@@oxXXxo@@@+++++@@@@@++++=
     =+++++++++++@++++@*XXXXXX*@++++@+++++++++++=
    =+++++++++@@@@@@@++*XXXXXX*++@@@@@@@+++++++++=
   =+++++++++++@@@@@+++*XXXXXX*+++@@@@@+++++++++++=
   -++++++++++++++++++++XXXXXX*+++++++++++++++++++-
    .=+******+++++++++++XXXXXX+++++++++++******+=.
    -++**oooooooo****+++XXXXXX+++****oooooooo**++-
   =+++++**ooooooooooo*+xXXXXX+*ooooooooooo**+++++=.
 .=======+++*ooooooooo+*XXXXXXo+*oooooooo*+++=======:
         =++++**ooooo**xXXXXXXX**ooooo**++++=
        :+++++++**oo*+xXXXXXXXXx+*oo**+++++++:
        =++++=-=+++**xXXxo**oxXXx***++=-=++++=
       .-:.     =++++x-.      .-o++++=     .::.
                 =+++*+        +*+++=
                  =+++o*=-..-=*o+++=
                  :+=:X#-:::::%X:=+:
                  :*+ XX      x% +*:
                   =*+#=      -#**=
                    +*xo=-::-=ox*+
                     =**********=
                      .--=++=--:`.slice(1);

  function escrever(texto, { classe, href } = {}) {
    const p = document.createElement('p');
    if (classe) p.className = classe;
    if (href) {
      const a = document.createElement('a');
      a.href = href;
      a.textContent = texto;
      p.append(a);
    } else {
      p.textContent = texto;
    }
    saida.append(p);
  }

  // Aceita maiúsculas e acentos: "Experiência" vale "experiencia"
  const simples = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const limpo = (el) => el.textContent.replace(/\s+/g, ' ').trim();

  const lerPares = (raizDosPares) => raizDosPares.querySelectorAll('dt').forEach((dt) => {
    const partes = [...dt.nextElementSibling.childNodes].map((no) => limpo(no).replace(/,$/, '')).filter(Boolean);
    escrever(`${limpo(dt)}: ${partes.join(', ')}`);
  });
  const lerCaso = (caso) => {
    escrever(limpo(caso.querySelector('.abrir')));
    lerPares(caso.querySelector('.detalhes'));
    const sigilo = caso.querySelector('.sigilo');
    if (sigilo) escrever(limpo(sigilo));
    const link = caso.querySelector('.detalhes a');
    if (link) escrever(limpo(link), { href: link.href });
  };
  const lerContatos = () => document.querySelectorAll('[data-contato]').forEach((a) => {
    escrever(limpo(a), { href: a.href });
  });
  const abrirContato = (nome) => () => {
    const a = [...document.querySelectorAll('[data-contato]')].find((c) => simples(limpo(c)) === nome);
    if (a) escrever(a.href, { href: a.href });
  };

  // Pasta = Map; arquivo = função que escreve o conteúdo
  const projetos = [...document.querySelectorAll('[data-projeto]')];
  const nomeDoArquivo = (caso) => `${simples(limpo(caso.querySelector('.abrir'))).replace(/[^a-z0-9]+/g, '-')}.txt`;
  const pastaProjetos = new Map(projetos.map((caso) => [nomeDoArquivo(caso), () => lerCaso(caso)]));
  const emRevisao = document.querySelector('.em-revisao:not([hidden])');
  if (emRevisao) pastaProjetos.set('agentes-em-revisao.txt', () => escrever(limpo(emRevisao.lastElementChild)));
  const lerSobre = () => {
    escrever(limpo($('quem-sou')));
    lerPares($('ficha'));
  };
  const casa = new Map([
    ['sobre.txt', lerSobre],
    ['experiencia.txt', () => document.querySelectorAll('#experiencia .caso').forEach((caso, i) => {
      if (i) escrever(' ');
      lerCaso(caso);
    })],
    ['skills.txt', () => {
      escrever(`Foco: ${limpo($('foco'))}`);
      lerPares($('ferramentas'));
    }],
    ['contato.txt', lerContatos],
    ['projetos', pastaProjetos],
  ]);

  let local = []; // pastas abaixo de CASA
  // Devolve { partes, item }; item fica undefined se o caminho não existe
  function achar(caminho) {
    let texto = simples(caminho).replace(/^~(?=\/|$)/, CASA);
    let partes = [...local];
    if (texto.startsWith('/')) {
      if (texto !== CASA && !texto.startsWith(`${CASA}/`)) return {};
      partes = [];
      texto = texto.slice(CASA.length);
    }
    for (const parte of texto.split('/')) {
      if (parte === '..') partes.pop(); // acima da pasta inicial não há nada
      else if (parte && parte !== '.') partes.push(parte);
    }
    let item = casa;
    for (const parte of partes) item = item instanceof Map ? item.get(parte) : undefined;
    return { partes, item };
  }
  const listar = (pastaAtual) => [...pastaAtual].map(([nome, item]) => (item instanceof Map ? `${nome}/` : nome)).sort();
  const semOpcoes = (args) => args.filter((a) => !a.startsWith('-'));

  const AJUDA = [
    ['help', 'mostra esta lista'],
    ['whoami', 'quem está usando o console'],
    ['pwd', 'pasta atual'],
    ['ls', 'lista os arquivos'],
    ['cd', 'entra em uma pasta'],
    ['cat', 'lê um arquivo'],
    ['date', 'data e hora em São Paulo'],
    ['clear', 'limpa a tela'],
    ['about', 'quem sou eu'],
    ['projetos', 'lista os projetos'],
    ['github', 'link do GitHub'],
    ['linkedin', 'link do LinkedIn'],
    ['instagram', 'link do Instagram'],
    ['contato', 'onde me encontrar'],
    ['intro', 'toca a abertura de novo'],
  ];

  const comandos = new Map(Object.entries({
    help() { AJUDA.forEach(([nome, texto]) => escrever(nome.padEnd(11) + texto)); },
    whoami() { escrever(USUARIO); },
    pwd() { escrever([CASA, ...local].join('/')); },
    ls(args) {
      const [alvo = '.'] = semOpcoes(args);
      const { item } = achar(alvo);
      if (!item) escrever(`ls: ${alvo}: arquivo ou pasta não encontrado`);
      else if (item instanceof Map) listar(item).forEach((nome) => escrever(nome));
      else escrever(alvo);
    },
    cd([alvo = '~']) {
      const { partes, item } = achar(alvo);
      if (!item) escrever(`cd: ${alvo}: pasta não encontrada`);
      else if (!(item instanceof Map)) escrever(`cd: ${alvo}: não é uma pasta`);
      else local = partes;
    },
    cat(args) {
      const alvos = semOpcoes(args);
      if (!alvos.length) escrever('Uso: cat arquivo. Exemplo: cat sobre.txt');
      alvos.forEach((alvo) => {
        const { item } = achar(alvo);
        if (!item) escrever(`cat: ${alvo}: arquivo não encontrado`);
        else if (item instanceof Map) escrever(`cat: ${alvo}: é uma pasta`);
        else item();
      });
    },
    // Horário fixo de São Paulo: não revela o fuso de quem visita
    date() { escrever(new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'full', timeStyle: 'medium' })); },
    clear() { saida.replaceChildren(); },
    about: lerSobre,
    projetos() {
      if (emRevisao) escrever('Agentes de IA e automação: em revisão.');
      projetos.forEach((caso) => {
        const link = caso.querySelector('.detalhes a');
        escrever(`${numero(caso)}  ${limpo(caso.querySelector('.abrir'))}`, { href: link && link.href });
      });
    },
    github: abrirContato('github'),
    linkedin: abrirContato('linkedin'),
    instagram: abrirContato('instagram'),
    contato: lerContatos,
    intro() {
      if (menosMovimento.matches) {
        escrever('A abertura fica desligada porque seu sistema pede menos movimento.');
        return;
      }
      try { sessionStorage.removeItem('intro-vista'); } catch { /* sem armazenamento, ela toca sempre */ }
      location.reload();
    },
    // Escondidos: não entram no help nem no Tab
    sudo() { escrever(`${USUARIO} não está no arquivo sudoers. Este incidente será reportado.`); },
    nmap() {
      escrever('Varredura simulada de matheus.local');
      escrever('PORTA      ESTADO  SERVIÇO');
      escrever('31337/tcp  open    elite');
    },
    lobo() {
      const pre = document.createElement('pre');
      pre.className = 'lobo';
      pre.setAttribute('role', 'img');
      pre.setAttribute('aria-label', 'Desenho de um lobo de seis olhos');
      // Os olhos são os trechos de @
      LOBO.split(/(@+)/).forEach((trecho) => {
        const parte = document.createElement(trecho.startsWith('@') ? 'b' : 'span');
        parte.textContent = trecho;
        pre.append(parte);
      });
      saida.append(pre);
    },
  }));

  const prompt = () => `~${local.map((p) => `/${p}`).join('')}$`;
  const historico = [];
  let posicao = 0; // onde as setas estão no histórico
  let listado = ''; // texto cujas opções o Tab já mostrou

  function trocarEntrada(texto) {
    entrada.value = texto;
    entrada.setSelectionRange(texto.length, texto.length);
  }

  // Completa o comando ou o caminho. Devolve false se não havia nada a fazer:
  // aí o Tab segue o normal e ninguém fica preso no console.
  function completar() {
    if (!entrada.value.trim() || entrada.selectionStart !== entrada.value.length) return false;
    const partes = entrada.value.trimStart().split(/\s+/);
    const ultima = partes.pop();
    let base = '';
    let opcoes;
    if (!partes.length) opcoes = AJUDA.map(([nome]) => `${nome} `);
    else {
      if (!['ls', 'cd', 'cat'].includes(simples(partes[0]))) return false;
      base = ultima.slice(0, ultima.lastIndexOf('/') + 1);
      const { item } = achar(base || '.');
      if (!(item instanceof Map)) return false;
      opcoes = listar(item);
      if (simples(partes[0]) === 'cd') opcoes = opcoes.filter((o) => o.endsWith('/'));
    }
    const inicio = simples(ultima.slice(base.length));
    opcoes = opcoes.filter((o) => o.startsWith(inicio));
    if (!opcoes.length) return false;
    let comum = opcoes[0];
    while (!opcoes.every((o) => o.startsWith(comum))) comum = comum.slice(0, -1);
    const nova = [...partes, base + comum].join(' ');
    // Nada mudou: mostra as opções uma vez; no próximo Tab o foco segue em frente
    if (nova === entrada.value && (opcoes.length === 1 || listado === nova)) return false;
    trocarEntrada(nova);
    if (opcoes.length > 1) {
      listado = nova;
      escrever(opcoes.map((o) => o.trim()).join('  '), { classe: 'cmd' });
      saida.scrollTop = saida.scrollHeight;
    }
    return true;
  }

  entrada.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      posicao = Math.min(historico.length, Math.max(0, posicao + (e.key === 'ArrowUp' ? -1 : 1)));
      trocarEntrada(historico[posicao] ?? '');
    } else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && completar()) {
      e.preventDefault();
    }
  });

  $('console-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const digitado = entrada.value.trim();
    entrada.value = '';
    listado = '';
    if (!digitado) return;
    if (historico[historico.length - 1] !== digitado) historico.push(digitado);
    posicao = historico.length;
    escrever(`${prompt()} ${digitado}`, { classe: 'cmd' });
    const eco = saida.lastElementChild;
    const [nome, ...args] = digitado.split(/\s+/);
    const comando = comandos.get(simples(nome));
    if (comando) comando(args);
    else escrever(`Comando não encontrado: ${nome}. Digite help para ver a lista.`);
    $('console-prompt').textContent = prompt();
    // Vai para o fim, mas sem esconder o começo de uma resposta longa
    saida.scrollTop = saida.scrollHeight;
    if (eco.isConnected) saida.scrollTop = Math.min(saida.scrollTop, eco.offsetTop - 8);
  });

  $('console').hidden = false;
  escrever('Digite help para ver os comandos.');
})();

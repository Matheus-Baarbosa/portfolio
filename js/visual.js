/* ===== VISUAL DO SITE (a intro fica em script.js) ===== */
const TEMPO_LETRA_LED = 110;      // intervalo entre uma letra acesa e a próxima (ms)
const TEMPO_TECLA_FICHA = 28;     // por letra, nos títulos dos projetos (ms)
const QUADROS_DIVISORIA = 10;     // quadros por segundo das divisórias em ASCII
const QUADROS_BORDA = 20;         // máximo de quadros por segundo nas bordas do Sobre
const INTERVALO_OLHOS = 13;       // segundos entre uma aparição dos olhos e a próxima, em cada borda
const INTERVALO_FOTO = [6000, 8000]; // o glitch da foto acontece a cada 6 a 8 segundos (ms)

(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  const limitar = (v) => Math.min(1, Math.max(0, v));

  // Pseudoaleatório fixo por posição: o desenho não muda entre quadros
  const acaso = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  // Nada começa enquanto a intro cobre a tela
  const fundo = $('fundo');
  const depoisDaIntro = new Promise((pronto) => {
    if (!raiz.classList.contains('com-intro')) { pronto(); return; }
    const vigia = new MutationObserver(() => {
      // Na saída da intro o body ganha um filtro, e aí "fixed" passa a contar do topo
      // da página. Compensa a rolagem para o fundo não sair do lugar.
      fundo.style.top = raiz.classList.contains('intro-saindo') ? `${scrollY}px` : '';
      if (raiz.classList.contains('com-intro')) return;
      vigia.disconnect();
      pronto();
    });
    vigia.observe(raiz, { attributeFilter: ['class'] });
  });

  // Um relógio só para todas as animações em canvas e texto. Cada uma roda apenas
  // com o elemento na tela; sem nenhuma ativa, o relógio para.
  const ativas = new Map(); // elemento -> função(ms desde o último quadro)
  let quadro = 0;
  let anterior = 0;
  function bater(agora) {
    const passou = Math.min(100, agora - anterior);
    anterior = agora;
    ativas.forEach((animar) => animar(passou));
    quadro = ativas.size ? requestAnimationFrame(bater) : 0;
  }
  function ligar(el, animar) {
    ativas.set(el, animar);
    if (quadro) return;
    anterior = performance.now();
    quadro = requestAnimationFrame(bater);
  }
  const desligar = (el) => ativas.delete(el);

  function aoVer(el, mudou, opcoes) {
    const olheiro = new IntersectionObserver((lista) => mudou(lista[lista.length - 1].isIntersecting), opcoes);
    olheiro.observe(el);
    return olheiro;
  }

  /* ---------- Fundo: brilho que acompanha a rolagem ---------- */
  const brilho = $('brilho');
  let brilhoPedido = false;
  function moverBrilho() {
    brilhoPedido = false;
    const p = menosMovimento.matches ? 0 : limitar(scrollY / Math.max(1, raiz.scrollHeight - innerHeight));
    // Vai de um lado ao outro e volta, descendo um pouco
    const x = 28 * Math.cos(p * Math.PI * 3);
    const y = -22 + 44 * p;
    brilho.style.transform = `translate3d(${x.toFixed(2)}vw, ${y.toFixed(2)}vh, 0)`;
  }
  const pedirBrilho = () => {
    if (brilhoPedido) return;
    brilhoPedido = true;
    requestAnimationFrame(moverBrilho);
  };
  addEventListener('scroll', pedirBrilho, { passive: true });
  addEventListener('resize', pedirBrilho);
  menosMovimento.addEventListener('change', pedirBrilho);
  moverBrilho();

  /* ---------- Nome em painel de LED ---------- */
  // Letras próprias, 5 x 7 pontos. Os símbolos só aparecem no glitch.
  const LETRAS = {
    M: 'X...X XX.XX X.X.X X.X.X X...X X...X X...X',
    A: '.XXX. X...X X...X XXXXX X...X X...X X...X',
    T: 'XXXXX ..X.. ..X.. ..X.. ..X.. ..X.. ..X..',
    H: 'X...X X...X X...X XXXXX X...X X...X X...X',
    E: 'XXXXX X.... X.... XXXX. X.... X.... XXXXX',
    U: 'X...X X...X X...X X...X X...X X...X .XXX.',
    S: '.XXXX X.... X.... .XXX. ....X ....X XXXX.',
    B: 'XXXX. X...X X...X XXXX. X...X X...X XXXX.',
    R: 'XXXX. X...X X...X XXXX. X.X.. X..X. X...X',
    O: '.XXX. X...X X...X X...X X...X X...X .XXX.',
    '#': '.X.X. .X.X. XXXXX .X.X. XXXXX .X.X. .X.X.',
    '%': 'XX..X XX..X ...X. ..X.. .X... X..XX X..XX',
    '*': '..... X.X.X .XXX. XXXXX .XXX. X.X.X .....',
    '=': '..... ..... XXXXX ..... XXXXX ..... .....',
    '<': '...X. ..X.. .X... X.... .X... ..X.. ...X.',
    '>': '.X... ..X.. ...X. ....X ...X. ..X.. .X...',
    0: '.XXX. X...X X..XX X.X.X XX..X X...X .XXX.',
    1: '..X.. .XX.. ..X.. ..X.. ..X.. ..X.. .XXX.',
  };
  const SIMBOLOS = '#%*=<>01';
  const PONTOS = Object.fromEntries(Object.entries(LETRAS).map(([letra, desenho]) => [
    letra, desenho.split(' ').flatMap((linha, y) => [...linha].flatMap((c, x) => (c === 'X' ? [[x, y]] : []))),
  ]));
  const BORDA = 2;
  const COLUNAS = 45; // 7 letras x 5 + 6 espaços + bordas
  const LINHAS_LED = 22; // 2 palavras x 7 + 4 de vão (por onde os olhos do lobo aparecem) + bordas

  const nome = $('nome');
  const painel = $('painel');
  const tinta = painel.getContext('2d');
  const palavras = nome.textContent.trim().toUpperCase().split(/\s+/);
  const letras = palavras.flatMap((palavra, l) => [...palavra].map((letra, n) => ({
    letra, x: BORDA + n * 6, y: BORDA + l * 11,
  })));
  let cel = 0, dx = 0, dy = 0, apagado, pontos;
  let tempoLed = menosMovimento.matches ? Infinity : 0;
  const FIM_LED = letras.length * TEMPO_LETRA_LED + 260;

  // Cada tipo de ponto aceso, com o halo, é desenhado uma vez e depois só carimbado
  function criarPonto(cor, halo, tam = cel) {
    const c = document.createElement('canvas');
    c.width = c.height = tam * 3;
    const g = c.getContext('2d');
    const lado = Math.max(1, Math.round(tam * 0.8));
    const margem = Math.round((tam * 3 - lado) / 2);
    g.fillStyle = cor;
    if (halo) { g.shadowColor = halo; g.shadowBlur = tam * 0.9; }
    g.fillRect(margem, margem, lado, lado);
    return c;
  }

  function medirPainel() {
    const d = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(painel.clientWidth * d);
    const h = Math.round(painel.clientHeight * d);
    if (!w || !h || (painel.width === w && painel.height === h && cel)) return;
    painel.width = w;
    painel.height = h;
    cel = Math.max(1, Math.floor(Math.min(w / COLUNAS, h / LINHAS_LED)));
    // Pontos inteiros deixam uma sobra à direita: ela vira mais colunas apagadas
    const colunas = Math.floor(w / cel);
    dx = Math.floor((colunas - COLUNAS) / 2) * cel;
    dy = Math.floor((h - cel * LINHAS_LED) / 2);
    pontos = {
      aceso: criarPonto('#ff2b3d', 'rgb(255 30 50 / .75)'),
      quente: criarPonto('#ffd9d6', 'rgb(255 90 90 / .9)'),
      ciano: criarPonto('rgb(0 225 235 / .8)'),
      rosa: criarPonto('rgb(255 90 150 / .8)'),
    };
    const desligado = criarPonto('rgb(255 60 75 / .13)');
    apagado = document.createElement('canvas');
    apagado.width = w;
    apagado.height = h;
    const g = apagado.getContext('2d');
    for (let y = 0; y < LINHAS_LED; y++) for (let x = 0; x < colunas; x++) {
      g.drawImage(desligado, (x - 1) * cel, dy + (y - 1) * cel);
    }
    desenharNome();
  }

  // glitch: { passo, forca, separa }, com separa em pontos do painel
  function desenharNome(glitch) {
    if (!cel) return;
    tinta.globalAlpha = 1;
    tinta.clearRect(0, 0, painel.width, painel.height);
    tinta.drawImage(apagado, 0, 0);
    const camada = (tipo, forca, desvio) => letras.forEach(({ letra, x, y }, n) => {
      const luz = forca(n);
      if (luz <= 0) return;
      tinta.globalAlpha = luz;
      let desenho = letra;
      if (glitch && acaso(n, glitch.passo + 71) < 0.6 * glitch.forca) {
        desenho = SIMBOLOS[Math.floor(acaso(n + 3, glitch.passo * 9) * SIMBOLOS.length)];
      }
      PONTOS[desenho].forEach(([px, py]) => {
        // No glitch, algumas linhas do painel escorregam para o lado
        const solta = glitch && acaso(y + py, glitch.passo + 40) < 0.35 * glitch.forca;
        const escorrega = solta ? Math.round((acaso(y + py, glitch.passo + 80) - 0.5) * 5) : 0;
        tinta.drawImage(pontos[tipo], dx + Math.round((x + px - 1 + escorrega + desvio) * cel), dy + (y + py - 1) * cel);
      });
    });
    if (glitch) {
      camada('rosa', () => 0.85, -glitch.separa);
      camada('ciano', () => 0.85, glitch.separa);
      camada('aceso', () => 1, 0);
      return;
    }
    const idade = (n) => tempoLed - n * TEMPO_LETRA_LED;
    camada('aceso', (n) => limitar(idade(n) / 90), 0);
    // A letra acende quase branca e esfria até o vermelho
    camada('quente', (n) => (idade(n) > 0 ? 0.8 * limitar(1 - idade(n) / 260) : 0), 0);
  }

  let nomeVisivel = false;
  let podeAcender = false;
  function acenderNome() {
    if (tempoLed >= FIM_LED || !podeAcender || !nomeVisivel) { if (tempoLed < FIM_LED) desligar(painel); return; }
    ligar(painel, (passou) => {
      tempoLed += passou;
      if (tempoLed >= FIM_LED) desligar(painel);
      desenharNome();
    });
  }

  /* ---------- Glitch no nome e olhos do lobo ---------- */
  // Mouse: glitch enquanto entra, separação de cores enquanto fica, normal ao sair.
  // Toque: o mesmo glitch, e volta sozinho. Com menos movimento, só os olhos acendem.
  const DURACAO_GLITCH = 900;
  const PASSO_GLITCH = 90;
  const lobo = $('lobo-atras');
  let toque = 0;
  const olhar = (sim) => lobo.classList.toggle('olhando', sim);

  function normalizarNome() {
    clearTimeout(toque);
    olhar(false);
    if (tempoLed < FIM_LED) return; // ainda acendendo
    desligar(painel);
    desenharNome();
  }
  function glitchNoNome(ficar) {
    normalizarNome();
    olhar(true);
    if (!ficar) toque = setTimeout(normalizarNome, DURACAO_GLITCH);
    if (menosMovimento.matches || tempoLed < FIM_LED) return;
    let t = 0;
    let feito = -1;
    ligar(painel, (passou) => {
      t += passou;
      const passo = Math.floor(t / PASSO_GLITCH);
      if (passo === feito) return;
      feito = passo;
      const forca = limitar(1 - t / DURACAO_GLITCH);
      desenharNome({ passo, forca, separa: 0.3 + 0.7 * forca * acaso(passo, 17) });
      if (!forca) desligar(painel);
    });
  }
  nome.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') glitchNoNome(true); });
  nome.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') normalizarNome(); });
  nome.addEventListener('click', (e) => { if (e.pointerType !== 'mouse') glitchNoNome(false); });

  new ResizeObserver(medirPainel).observe(painel);
  medirPainel();
  aoVer(painel, (visivel) => {
    nomeVisivel = visivel;
    if (!visivel) normalizarNome();
    acenderNome();
  });
  depoisDaIntro.then(() => { podeAcender = true; acenderNome(); });

  /* ---------- Lobo de seis olhos atrás do nome ---------- */
  // O lobo da intro (lobo.js), parado de boca fechada. Os olhos ficam em outra
  // camada, para acenderem só com uma transição de opacidade.
  const SO_OLHOS = 2.79;      // segundos: os seis olhos abertos, antes de o corpo surgir
  const BOCA_FECHADA = 3.9;   // segundos: corpo inteiro, logo antes do bote
  function desenharLobo() {
    if (!lobo.clientWidth) return;
    const [corpo, olhos] = lobo.querySelectorAll('canvas');
    [[corpo, BOCA_FECHADA, 3], [olhos, SO_OLHOS, 1]].forEach(([tela, momento, reforco]) => {
      Lobo(tela).desenhar(momento);
      // O desenho vem com fundo preto: o que é escuro vira transparente. O corpo ganha
      // reforço porque o pelo é escuro e o CSS o mostra a 8% de opacidade.
      const g = tela.getContext('2d');
      const img = g.getImageData(0, 0, tela.width, tela.height);
      const p = img.data;
      for (let i = 0; i < p.length; i += 4) {
        const luz = Math.max(p[i], p[i + 1], p[i + 2]);
        const a = luz < 10 ? 0 : luz;
        if (a) for (let c = 0; c < 3; c++) p[i + c] = p[i + c] * 255 / a;
        p[i + 3] = a * reforco;
      }
      g.putImageData(img, 0, 0);
    });
  }
  const prepararLobo = () => new ResizeObserver(desenharLobo).observe(lobo);
  if (typeof Lobo !== 'undefined') document.fonts.load('bold 16px "JetBrains Mono"').then(prepararLobo, prepararLobo);

  /* ---------- Divisórias em ASCII ---------- */
  const ALTURA = 6; // linhas de texto

  // Pelos: cada fio nasce embaixo e se inclina com um vento lento
  function pelos(cols, t) {
    const vento = (x) => 0.9 * Math.sin(x * 0.07 - t * 0.55) + 0.5 * Math.sin(x * 0.19 + t * 0.35);
    const comprimento = (x) => 1 + 5 * acaso(x, 5) ** 1.4 * (0.65 + 0.35 * Math.sin(x * 0.11));
    return Array.from({ length: ALTURA }, (_, l) => {
      const y = ALTURA - 1 - l; // altura a partir da raiz
      return Array.from({ length: cols }, (_, x) => {
        const v = vento(x);
        const raizDoFio = Math.round(x - v * y * 0.8);
        const sobra = comprimento(raizDoFio) - y;
        if (sobra <= 0) return ' ';
        if (sobra < 0.5) return v > 0.4 ? ',' : v < -0.4 ? '`' : "'";
        if (sobra < 0.9) return ':';
        return v > 0.4 ? '/' : v < -0.4 ? '\\' : '|';
      }).join('');
    }).join('\n');
  }

  // Garras: grupos de quatro riscos que descem devagar, ficam e somem pela ponta de cima
  function garras(cols, t) {
    const tela = Array.from({ length: ALTURA }, (_, l) => (
      Array.from({ length: cols }, (_, x) => (l === 3 && x % 2 === 0 ? '-' : ' '))
    ));
    const grupos = Math.max(1, Math.round(cols / 30));
    const PERIODO = 14; // segundos
    for (let g = 0; g < grupos; g++) {
      const centro = Math.round(((g + 0.5) / grupos) * cols + (acaso(g, 9) - 0.5) * 6);
      const fase = (t / PERIODO + 0.3 + g * 0.37) % 1;
      for (let n = 0; n < 4; n++) {
        const ponta = limitar((fase - n * 0.02) / 0.25) * ALTURA;       // até onde o risco desceu
        const rastro = limitar((fase - 0.68 - n * 0.02) / 0.25) * ALTURA; // o que já se fechou
        const curto = n === 0 || n === 3 ? 1 : 0; // as garras de fora são menores
        for (let l = curto; l < ALTURA - curto; l++) {
          if (l >= ponta || l < rastro) continue;
          const x = centro + (n - 1.5) * 5 + (ALTURA / 2 - l) * 1.2 | 0;
          const extremo = l === curto ? " '" : l === ALTURA - 1 - curto ? '. ' : l + 1 >= ponta ? ', ' : '//';
          [...extremo].forEach((c, i) => {
            if (tela[l][x + i] !== undefined) tela[l][x + i] = c;
          });
        }
        // Falha na linha tracejada em volta do corte
        [-1, 2].forEach((lado) => {
          const x = (centro + (n - 1.5) * 5 | 0) + lado;
          if (ponta > 3 && rastro < 3 && tela[3][x] === '-') tela[3][x] = ' ';
        });
      }
    }
    return tela.map((linha) => linha.join('')).join('\n');
  }

  const divisorias = [...document.querySelectorAll('[data-divisa]')].map((el, i) => {
    const desenho = el.dataset.divisa === 'garras' ? garras : pelos;
    const texto = document.createTextNode('');
    el.append(texto);
    let t = i * 3.1;
    let cols = 0;
    let visivel = false;
    let espera = 0;
    const pintar = () => { texto.data = desenho(cols, t); };
    new ResizeObserver(() => {
      const novas = Math.floor(el.clientWidth / (parseFloat(getComputedStyle(el).fontSize) * 0.6));
      if (novas === cols) return;
      cols = novas;
      pintar();
    }).observe(el);
    const ajustar = () => {
      if (!visivel || menosMovimento.matches) { desligar(el); return; }
      ligar(el, (passou) => {
        espera += passou;
        if (espera < 1000 / QUADROS_DIVISORIA) return;
        t += espera / 1000;
        espera = 0;
        pintar();
      });
    };
    return { el, ajustar, ver: (v) => { visivel = v; ajustar(); } };
  });
  depoisDaIntro.then(() => divisorias.forEach(({ el, ver }) => aoVer(el, ver)));

  /* ---------- Sobre: título em LED ---------- */
  // Mesmas letras e pontos do nome na capa; acende uma vez, quando aparece na tela.
  function criarLetreiro(tela, texto) {
    const colunas = texto.length * 6 - 1 + BORDA * 2;
    const linhas = 7 + BORDA * 2;
    const fim = texto.length * TEMPO_LETRA_LED + 260;
    const g = tela.getContext('2d');
    let t = menosMovimento.matches ? Infinity : 0;
    let tam = 0, sx = 0, sy = 0, aceso, quente, desligado;
    function desenhar() {
      if (!tam) return;
      const ponto = (qual, x, y) => g.drawImage(qual, sx + (x - 1) * tam, sy + (y - 1) * tam);
      g.globalAlpha = 1;
      g.clearRect(0, 0, tela.width, tela.height);
      for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) ponto(desligado, x, y);
      [...texto].forEach((letra, n) => {
        const idade = t - n * TEMPO_LETRA_LED;
        if (idade <= 0) return;
        [[aceso, limitar(idade / 90)], [quente, 0.8 * limitar(1 - idade / 260)]].forEach(([qual, luz]) => {
          g.globalAlpha = luz;
          if (luz) PONTOS[letra].forEach(([x, y]) => ponto(qual, BORDA + n * 6 + x, BORDA + y));
        });
      });
    }
    new ResizeObserver(() => {
      const d = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(tela.clientWidth * d);
      const h = Math.round(tela.clientHeight * d);
      if (!w || !h || (tela.width === w && tela.height === h && tam)) return;
      tela.width = w;
      tela.height = h;
      tam = Math.max(1, Math.floor(Math.min(w / colunas, h / linhas)));
      sx = Math.floor((w - tam * colunas) / 2);
      sy = Math.floor((h - tam * linhas) / 2);
      aceso = criarPonto('#ff2b3d', 'rgb(255 30 50 / .75)', tam);
      quente = criarPonto('#ffd9d6', 'rgb(255 90 90 / .9)', tam);
      desligado = criarPonto('rgb(255 60 75 / .13)', '', tam);
      desenhar();
    }).observe(tela);
    depoisDaIntro.then(() => aoVer(tela, (visivel) => {
      if (!visivel || t >= fim) { desligar(tela); return; }
      ligar(tela, (passou) => {
        t += passou;
        if (t >= fim) desligar(tela);
        desenhar();
      });
    }, { threshold: 0.6 }));
    menosMovimento.addEventListener('change', () => {
      if (!menosMovimento.matches) return;
      t = Infinity;
      desligar(tela);
      desenhar();
    });
  }
  criarLetreiro($('letreiro-sobre'), 'SOBRE');

  /* ---------- Sobre: bordas em ASCII ---------- */
  const DENSIDADE = '@%#*+=-:.'; // do mais denso ao mais leve
  const SINAIS = `${DENSIDADE}/\\|'`;
  const TONS = 12;
  // Olho esquerdo do lobo, inclinado para o focinho
  const OLHO_GRANDE = ['*#=     ', '=@@|@#= ', '  *@@@#='];
  const OLHO_PEQUENO = ['#=    ', '*@|@= ', ' =@@#='];
  const CORES_DO_OLHO = ['#ffc861', '#ff7a2e', '#b8321c'];
  const suave = (v, a, b) => { const k = limitar((v - a) / (b - a)); return k * k * (3 - 2 * k); };

  // Cada função devolve o que vai em uma célula: [sinal, tom de 0 a 1, fundo vermelho de 0 a 1]

  // Do preto ao vermelho. Fios de sangue descem devagar e algumas gotas se soltam.
  function sangue(x, y, t, linhas) {
    const p = limitar((y + 0.5) / linhas + 0.09 * Math.sin(x * 0.09 + t * 0.25) + 0.16 * (acaso(x, 3) - 0.5));
    let sinal = DENSIDADE[Math.min(8, Math.floor(p * 9))];
    let tom = 0.1 + 0.42 * p;
    let fundoDaCelula = y === linhas - 1 ? 1 : suave(p, 0.3, 1);
    if (acaso(x, 11) < 0.2) {
      const r = acaso(x, 12);
      const ponta = ((t / (11 + 12 * r) + acaso(x, 13)) % 1) * (linhas + 7);
      const cauda = ponta - 3 - 4 * r;
      if (y <= ponta && y >= cauda) {
        const k = (y - cauda) / (ponta - cauda);
        tom = Math.max(tom, 0.35 + 0.5 * k);
        fundoDaCelula = Math.max(fundoDaCelula, 0.75 * k);
      }
    }
    if (acaso(x, 21) < 0.05) { // gota: cai acelerando, com um rastro curto
      const tempo = (t + 20 * acaso(x, 22)) % (7 + 6 * acaso(x, 23));
      const queda = Math.floor(tempo * tempo * 2.2);
      if (y === queda) { sinal = '@'; tom = 1; }
      else if (y === queda - 1) { sinal = ':'; tom = 0.8; }
    }
    return [sinal, tom, fundoDaCelula];
  }

  // Do vermelho ao preto, em tufos que terminam em ponta e balançam de leve
  function pelagem(x, y, t, linhas) {
    const vento = 0.55 * Math.sin(x * 0.05 - t * 0.5) + 0.3 * Math.sin(x * 0.13 + t * 0.3);
    const raizDoFio = Math.round(x - vento * y * 0.8);
    const tufo = Math.floor(raizDoFio / 7);
    const meio = tufo * 7 + 2 + 2 * acaso(tufo, 31);
    const perto = 1 - Math.min(1, Math.abs(raizDoFio - meio) / 4.5);
    const comprimento = linhas * (0.3 + 0.7 * perto * (0.55 + 0.45 * acaso(tufo, 32))) + acaso(raizDoFio, 33) - 0.5;
    const sobra = comprimento - y;
    if (y && sobra <= 0) return null;
    const q = y / linhas;
    if (y && sobra < 0.7) return ["'", 0.55, 0];
    if (y && sobra < 1.8) return [vento > 0.25 ? '\\' : vento < -0.25 ? '/' : '|', 0.62, 0];
    return [DENSIDADE[8 - Math.min(8, Math.floor(q * 9))], 0.55 - 0.3 * q, y ? 1 - suave(q, 0, 0.85) : 1];
  }

  function criarBorda(tela, i) {
    const g = tela.getContext('2d');
    const celula = tela.dataset.borda === 'pelos' ? pelagem : sangue;
    const COR = getComputedStyle(tela).getPropertyValue('--faixa').trim();
    let t = 8;
    let relogio = i * INTERVALO_OLHOS / 2; // as duas bordas se revezam
    let espera = 0;
    let visivel = false;
    let linhas = 0, colunas = 0, lw = 0, lh = 0, folha;

    // Olhos: surgem, ficam um pouco e somem; a cada vez, em outro lugar
    function olhos() {
      const vez = Math.floor(relogio / INTERVALO_OLHOS);
      const s = relogio % INTERVALO_OLHOS - 2;
      const luz = Math.min(suave(s, 0, 0.7), 1 - suave(s, 2.8, 3.8));
      if (luz <= 0) return;
      const grande = linhas > 6;
      const desenho = grande ? OLHO_GRANDE : OLHO_PEQUENO;
      const largura = desenho[0].length;
      const vao = grande ? 3 : 2; // células entre o centro do rosto e cada olho
      const cx = Math.round(colunas * (0.2 + 0.6 * acaso(vez + 1, i + 51)));
      const topo = grande || celula === sangue ? 2 : 1;
      [-1, 1].forEach((lado) => {
        const x0 = lado < 0 ? cx - vao - largura : cx + vao;
        // Escurece em volta, para os olhos saírem do fundo
        const px = (x0 + largura / 2) * lw, py = (topo + 1.5) * lh, raio = lh * 2.6;
        const halo = g.createRadialGradient(px, py, 0, px, py, raio);
        halo.addColorStop(0, 'rgb(14 0 2 / .95)');
        halo.addColorStop(0.45, 'rgb(14 0 2 / .85)');
        halo.addColorStop(1, 'rgb(14 0 2 / 0)');
        g.globalAlpha = luz;
        g.fillStyle = halo;
        g.fillRect(px - raio, py - raio, raio * 2, raio * 2);
        desenho.forEach((linha, y) => [...linha].forEach((sinal, n) => {
          if (sinal === ' ') return;
          const x = x0 + (lado < 0 ? n : largura - 1 - n); // o direito é espelhado
          const tom = sinal === '@' ? 0 : sinal === '#' || sinal === '*' ? 1 : 2;
          if (sinal !== '|') {
            g.globalAlpha = luz * 0.4;
            g.fillStyle = CORES_DO_OLHO[tom];
            g.fillRect(x * lw, (topo + y) * lh, lw, lh);
          }
          g.globalAlpha = luz;
          carimbar(sinal, TONS + tom, x, topo + y);
        }));
      });
    }

    const carimbar = (sinal, tom, x, y) => g.drawImage(folha,
      SINAIS.indexOf(sinal) * lw, tom * lh, lw, lh, x * lw, y * lh, lw, lh);

    function desenhar() {
      if (!folha) return;
      g.globalAlpha = 1;
      g.clearRect(0, 0, tela.width, tela.height);
      for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) {
        const c = celula(x, y, t, linhas);
        if (!c) continue;
        if (c[2] > 0) {
          g.globalAlpha = c[2];
          g.fillStyle = COR;
          g.fillRect(x * lw, y * lh, lw, lh);
        }
        g.globalAlpha = 1;
        carimbar(c[0], Math.round(limitar(c[1]) * (TONS - 1)), x, y);
      }
      if (!menosMovimento.matches) olhos();
    }

    // Os sinais são escritos uma vez em cada tom; depois é só copiar
    function medir() {
      const d = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(tela.clientWidth * d);
      linhas = parseInt(getComputedStyle(tela).getPropertyValue('--linhas'), 10);
      const alt = Math.round(tela.clientHeight / linhas * d);
      if (!w || !alt || (tela.width === w && lh === alt && tela.height === alt * linhas)) return;
      lh = alt;
      lw = Math.round(lh * 0.53);
      colunas = Math.ceil(w / lw);
      tela.width = w;
      tela.height = lh * linhas;
      folha = document.createElement('canvas');
      folha.width = SINAIS.length * lw;
      folha.height = (TONS + CORES_DO_OLHO.length) * lh;
      const f = folha.getContext('2d');
      f.font = `600 ${lw / 0.6}px "Plex Mono", monospace`;
      f.textAlign = 'center';
      f.textBaseline = 'middle';
      for (let tom = 0; tom < TONS + CORES_DO_OLHO.length; tom++) {
        const k = tom / (TONS - 1);
        f.fillStyle = tom >= TONS ? CORES_DO_OLHO[tom - TONS] : `rgb(${43 + 212 * k | 0},${7 + 63 * k | 0},${12 + 70 * k | 0})`;
        [...SINAIS].forEach((s, n) => f.fillText(s, (n + 0.5) * lw, (tom + 0.5) * lh));
      }
      desenhar();
    }

    const ajustar = () => {
      if (!visivel || menosMovimento.matches) { desligar(tela); return; }
      ligar(tela, (passou) => {
        espera += passou;
        if (espera < 1000 / QUADROS_BORDA) return;
        t += espera / 1000;
        relogio += espera / 1000;
        espera = 0;
        desenhar();
      });
    };
    new ResizeObserver(medir).observe(tela);
    menosMovimento.addEventListener('change', () => { ajustar(); desenhar(); });
    depoisDaIntro.then(() => aoVer(tela, (v) => { visivel = v; ajustar(); }));
  }
  const prepararBordas = () => document.querySelectorAll('[data-borda]').forEach(criarBorda);
  document.fonts.load('600 16px "Plex Mono"').then(prepararBordas, prepararBordas);

  /* ---------- Projetos: o título se digita uma vez ---------- */
  // O texto inteiro está sempre na página; o que falta "digitar" só fica transparente.
  // Assim nada muda de lugar, e leitores de tela, console e arquivo do caso leem tudo.
  const fichas = [...document.querySelectorAll('[data-projeto]')].map((ficha) => {
    const partes = [ficha.querySelector('.case-file'), ficha.querySelector('.abrir')].map((el) => {
      const texto = el.textContent;
      const feito = document.createElement('span');
      const falta = document.createElement('span');
      falta.className = 'a-digitar';
      falta.textContent = texto;
      return { el, texto, feito, falta };
    });
    return { ficha, partes, total: partes.reduce((s, p) => s + p.texto.length, 0), t: 0, letras: 0, olheiro: null };
  });
  function concluirFicha(f) {
    desligar(f.ficha);
    if (f.olheiro) f.olheiro.disconnect();
    f.partes.forEach((p) => { p.el.textContent = p.texto; });
    f.ficha.classList.remove('digitando');
    f.pronta = true;
  }
  function digitarFicha(f, passou) {
    f.t += passou;
    const letrasAgora = Math.max(0, Math.floor(f.t / TEMPO_TECLA_FICHA));
    if (letrasAgora === f.letras) return;
    f.letras = letrasAgora;
    if (letrasAgora >= f.total) { concluirFicha(f); return; }
    let resto = letrasAgora;
    let cursor = false;
    f.partes.forEach((p) => {
      const n = Math.min(p.texto.length, resto);
      resto -= n;
      p.feito.textContent = p.texto.slice(0, n);
      p.falta.textContent = p.texto.slice(n);
      const aqui = !cursor && n < p.texto.length;
      p.feito.classList.toggle('cursor', aqui);
      cursor = cursor || aqui;
    });
  }
  if (!menosMovimento.matches) {
    fichas.forEach((f) => {
      f.partes.forEach((p) => p.el.replaceChildren(p.feito, p.falta));
      f.ficha.classList.add('digitando');
    });
    depoisDaIntro.then(() => fichas.forEach((f, i) => {
      if (f.pronta) return;
      // Fichas lado a lado começam uma depois da outra
      const vizinha = fichas[i - 1];
      const mesmaFileira = vizinha && f.ficha.offsetLeft > vizinha.ficha.offsetLeft;
      f.t = mesmaFileira ? vizinha.t - 260 : 0;
      f.olheiro = aoVer(f.ficha, (visivel) => {
        if (visivel) ligar(f.ficha, (passou) => digitarFicha(f, passou));
        else desligar(f.ficha);
      }, { threshold: 0.3 });
    }));
  }

  /* ---------- Foto da câmera: glitch ---------- */
  // De tempos em tempos, e mais forte ao passar o mouse. Uma camada desloca faixas da
  // foto; a outra soma cópias em vermelho e ciano. A força sobe e desce sem saltos.
  const camera = $('camera');
  const foto = camera.querySelector('img');
  const faixas = $('foto-faixas');
  const franjas = $('foto-franjas');
  const PASSO_FOTO = 90;
  let cameraVisivel = false;
  let proximoGlitch = 0;
  let copias; // a foto em vermelho e em ciano, escurecida para não clarear a cena

  function prepararFoto() {
    const w = foto.naturalWidth, h = foto.naturalHeight;
    [faixas, franjas].forEach((c) => { c.width = w; c.height = h; });
    copias = ['#a01020', '#007f86'].map((cor) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      g.drawImage(foto, 0, 0);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = cor;
      g.fillRect(0, 0, w, h);
      return c;
    });
  }
  const limparFoto = () => {
    desligar(camera);
    [faixas, franjas].forEach((c) => c.getContext('2d').clearRect(0, 0, c.width, c.height));
  };
  function glitchNaFoto(intensidade, duracao) {
    if (!cameraVisivel || menosMovimento.matches || !foto.naturalWidth) return;
    if (!copias) prepararFoto();
    limparFoto();
    const semente = Math.floor(Math.random() * 1000);
    const [gFaixas, gFranjas] = [faixas, franjas].map((c) => c.getContext('2d'));
    const w = faixas.width, h = faixas.height;
    let t = 0;
    let feito = -1;
    ligar(camera, (passou) => {
      t += passou;
      if (t >= duracao) { limparFoto(); return; }
      const passo = Math.floor(t / PASSO_FOTO) + semente;
      if (passo === feito) return;
      feito = passo;
      const forca = intensidade * Math.sin(Math.PI * limitar((t + PASSO_FOTO / 2) / (duracao + PASSO_FOTO)));
      const separa = forca * w * 0.022;
      gFaixas.clearRect(0, 0, w, h);
      gFranjas.clearRect(0, 0, w, h);
      gFranjas.globalCompositeOperation = 'lighter';
      gFranjas.globalAlpha = Math.min(1, forca * 1.4);
      for (let y = 0, i = 0; y < h; i++) {
        const alt = Math.min(h - y, Math.ceil(h * (0.02 + 0.09 * acaso(i, passo + 3))));
        const solta = acaso(i, passo + 40) < 0.2 + 0.3 * forca;
        const desvio = solta ? (acaso(i, passo + 80) - 0.5) * forca * w * 0.16 : 0;
        if (solta) gFaixas.drawImage(foto, 0, y, w, alt, desvio, y, w, alt);
        gFranjas.drawImage(copias[0], 0, y, w, alt, desvio - separa, y, w, alt);
        gFranjas.drawImage(copias[1], 0, y, w, alt, desvio + separa, y, w, alt);
        y += alt;
      }
    });
  }
  function agendarGlitch() {
    clearTimeout(proximoGlitch);
    if (!cameraVisivel || menosMovimento.matches) return;
    proximoGlitch = setTimeout(() => {
      glitchNaFoto(0.55, 450);
      agendarGlitch();
    }, INTERVALO_FOTO[0] + Math.random() * (INTERVALO_FOTO[1] - INTERVALO_FOTO[0]));
  }
  camera.addEventListener('pointerenter', () => {
    glitchNaFoto(1, 720);
    agendarGlitch(); // a contagem recomeça, para os dois não se emendarem
  });
  depoisDaIntro.then(() => aoVer(camera, (visivel) => {
    cameraVisivel = visivel;
    camera.classList.toggle('ativa', visivel);
    if (!visivel) limparFoto();
    agendarGlitch();
  }));

  // Preferência trocada com a página aberta
  menosMovimento.addEventListener('change', () => {
    divisorias.forEach(({ ajustar }) => ajustar());
    agendarGlitch();
    if (!menosMovimento.matches) return;
    limparFoto();
    tempoLed = Infinity;
    normalizarNome();
    fichas.filter((f) => !f.pronta).forEach(concluirFicha);
  });
})();

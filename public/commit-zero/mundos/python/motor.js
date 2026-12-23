// O MOTOR DA COBRA, em Python. Roda o código do jogador de verdade e grava cada passo; a tela só reproduz a gravação.
export const MOTOR = String.raw`
import sys, io, json, ast, builtins, traceback

LADOS = {'cima': (0, -1), 'baixo': (0, 1), 'esquerda': (-1, 0), 'direita': (1, 0)}
class Fim(BaseException): pass
class Bateu(BaseException): pass

class Mundo:
    def __init__(self, nivel, mapa):
        self.g = [list(l) for l in mapa['m']]; self.frutas = []; self.ruins = set(); self.portao = None; self.saida = None
        for y, l in enumerate(self.g):
            for x, c in enumerate(l):
                if c == 'C': self.corpo = [(x, y)]
                elif c == '*': self.frutas.append((x, y))
                elif c == 'x': self.ruins.add((x, y))
                elif c == 'S': self.saida = (x, y)
                elif c == 'P': self.portao = (x, y)
        self.fila = [tuple(f) for f in mapa.get('frutas', [])]
        if self.fila: self.frutas = [self.fila.pop(0)]
        self.trilho = [tuple(p) for p in mapa.get('gigante', [])]; self.gi = 0; self.gd = 1; self.gtam = mapa.get('tam', 0)
        self.senha = mapa.get('senha'); self.entrada = list(mapa.get('entrada', [])); self.texto = []; self.linha = ''; self.passos = 0; self.quadros = []; self.lingua = []; self.foto()
    def gigante(self):
        n = len(self.trilho); return [self.trilho[(self.gi - i) % n] for i in range(self.gtam)] if n else []
    def foto(self, ev=None):
        self.quadros.append({'c': list(self.corpo), 'f': list(self.frutas), 'g': self.gigante(), 'p': bool(self.portao), 'ev': ev, 't': len(self.texto), 'l': self.lingua[-1] if self.lingua else 0})
    def ver(self, p):
        x, y = p
        if not (0 <= y < len(self.g) and 0 <= x < len(self.g[y])) or self.g[y][x] == '#': return 'parede'
        if p in (self.corpo[:-1] if len(self.corpo) > 2 else self.corpo): return 'corpo' # a ponta do rabo sai da frente
        if self.trilho and (p in self.gigante() or p == self.adiante()): return 'serpente'
        if p == self.portao: return 'portao'
        if p in self.ruins: return 'vermelha'
        if p in self.frutas: return 'azul'
        if p == self.saida: return 'saida'
        return 'livre'
    def ao_lado(self, lado):
        if not isinstance(lado, str) or lado.strip().lower() not in LADOS: raise ValueError(f"lado desconhecido: {lado!r}. Use 'cima', 'baixo', 'esquerda' ou 'direita'")
        dx, dy = LADOS[lado.strip().lower()]; x, y = self.corpo[0]; return (x + dx, y + dy)
    def andar(self, lado, n=1):
        if isinstance(n, bool) or not isinstance(n, int): raise TypeError(f'andar precisa de um número inteiro de passos, mas recebeu {n!r}')
        self.ao_lado(lado)
        for _ in range(n):
            self.passos += 1
            if self.passos > 600: raise Fim('A cobra deu 600 passos e cansou. Seu laço termina?')
            p = self.ao_lado(lado); v = self.ver(p)
            if v in ('parede', 'corpo', 'serpente', 'portao', 'vermelha'):
                self.foto('bateu'); raise Bateu({'parede': 'A cobra bateu na parede.', 'corpo': 'A cobra mordeu o próprio corpo.', 'serpente': 'A serpente gigante pegou a cobra.', 'portao': 'O portão está fechado. Ele abre quando você mostra a senha com print.', 'vermelha': 'A cobra comeu um bug vermelho.'}[v])
            self.corpo.insert(0, p); ev = None
            if v == 'azul':
                self.frutas.remove(p); ev = 'comeu'
                if self.fila:
                    livres = [f for f in self.fila if f not in self.corpo and f not in self.gigante()] or self.fila; self.fila.remove(livres[0]); self.frutas = [livres[0]]
            else: self.corpo.pop()
            self.rastejar(); self.foto(ev)
    def rastejar(self):
        # Encontrou a cobra no caminho? A gigante recua, e ninguém fica preso para sempre.
        if not self.trilho: return
        if self.adiante() in self.corpo: self.gd = -self.gd
        else: self.gi = (self.gi + self.gd) % len(self.trilho)
    def adiante(self): return self.trilho[(self.gi + (1 if self.gd > 0 else -self.gtam)) % len(self.trilho)]
    def esperar(self):
        self.passos += 1
        if self.passos > 600: raise Fim('A cobra esperou demais. Seu laço termina?')
        self.rastejar(); self.foto()
    def restam(self): return len(self.frutas) + len(self.fila)
    def ganhou(self): return not self.restam() and (self.saida is None or self.corpo[0] == self.saida)
    def escrever(self, s):
        self.linha += s
        while '\n' in self.linha:
            a, self.linha = self.linha.split('\n', 1); self.texto.append(a[:300])
            if len(self.texto) > 300: raise Fim('Texto demais na tela. Seu laço termina?')
            if self.portao and self.senha is not None and a.strip() == str(self.senha): self.portao = None; self.foto('abriu')
            else: self.foto()
    def ler(self, pergunta=''):
        if pergunta: self.escrever(str(pergunta) + '\n')
        if not self.entrada: raise EOFError('não há mais nada para ler')
        v = self.entrada.pop(0); self.texto.append('> ' + v); self.foto(); return v

DICAS = {
 'NameError': 'Python não conhece esse nome. Confira a escrita, e se o texto está entre aspas.', 'IndentationError': 'O espaço no começo da linha está errado. Dentro de if, for, while e def, use 4 espaços.', 'TabError': 'Você misturou Tab com espaços.',
 'TypeError': 'Os tipos não combinam. Talvez um texto onde precisa de número: use int().', 'ValueError': 'O valor não serve para isso.', 'IndexError': 'A lista não tem essa posição. Ela começa em 0.', 'KeyError': 'O dicionário não tem essa chave.',
 'ZeroDivisionError': 'Não dá para dividir por zero.', 'EOFError': 'Você chamou input() mais vezes do que havia linhas.', 'FileNotFoundError': 'Esse arquivo não existe. Confira o nome.', 'AttributeError': 'Esse valor não tem essa função.', 'UnboundLocalError': 'A variável foi usada antes de receber um valor.', 'RecursionError': 'A função chamou a si mesma sem parar.',
}
def explicar(e, codigo):
    nome = type(e).__name__; linha = None
    if isinstance(e, SyntaxError):
        linha = e.lineno; m = e.msg or ''
        if nome in DICAS: d = DICAS[nome]
        elif "expected ':'" in m: d = 'Faltou os dois-pontos : no fim da linha.'
        elif 'never closed' in m: d = 'Um parêntese, colchete ou chave foi aberto e não foi fechado.'
        elif 'unterminated' in m: d = 'Faltou fechar as aspas.'
        elif "instead of '='" in m or "Maybe you meant '=='" in m: d = 'Para comparar, use == (dois iguais). Um só guarda um valor.'
        else: d = 'O Python não entendeu esta linha. Confira parênteses, aspas e dois-pontos.'
    else:
        for q in traceback.extract_tb(e.__traceback__):
            if q.filename == 'seu_codigo.py': linha = q.lineno
        d = DICAS.get(nome, '')
        if str(e).startswith(('lado desconhecido', 'andar precisa')): d = ''
    return {'erro': f'{nome}: {getattr(e, "msg", None) or e}', 'dica': d, 'linha': linha}

def um(nivel, mapa, codigo):
    M = Mundo(nivel, mapa); r = {}; conta = [0]
    class Saida(io.TextIOBase):
        def write(self, s): M.escrever(s); return len(s)
    def rastro(q, ev, arg):
        if q.f_code.co_filename != 'seu_codigo.py': return None
        if ev == 'line':
            conta[0] += 1; M.lingua[:] = [q.f_lineno]
            if conta[0] > 60000: raise Fim('A cobra ficou parada para sempre. Se nenhum lado estiver livre, use esperar().' if M.trilho and M.passos else f'O laço da linha {q.f_lineno} não termina.')
        return rastro
    for nome, txt in (mapa.get('arquivos') or {}).items():
        with open(nome, 'w') as f: f.write(txt)
    ns = {'__name__': '__main__', '__builtins__': {**vars(builtins), 'input': M.ler}, 'andar': M.andar, 'olhar': lambda lado: M.ver(M.ao_lado(lado)), 'cabeca': lambda: M.corpo[0], 'fruta': lambda: M.frutas[0] if M.frutas else None, 'restam': M.restam, 'esperar': M.esperar}
    velho = sys.stdout; sys.stdout = Saida()
    try:
        prog = compile(codigo, 'seu_codigo.py', 'exec'); sys.settrace(rastro)
        try: exec(prog, ns)
        finally: sys.settrace(None)
        if M.linha: M.escrever('\n')
        if M.portao: r = {'motivo': 'O portão continua fechado. O texto do print não é a senha.'}
        elif M.restam(): r = {'motivo': f'O programa acabou e ainda faltou fruta azul: {M.restam()}.'}
        elif not M.ganhou(): r = {'motivo': 'O programa acabou antes de a cobra chegar à torre.'}
        elif mapa.get('confere'):
            for conta_, certo in mapa['confere']:
                v = eval(conta_, ns)
                if v != certo: r = {'motivo': f'{conta_} deveria devolver {certo!r}, mas devolveu {v!r}.'}; break
    except (Bateu, Fim) as e: r = {'motivo': str(e), 'linha': M.lingua[-1] if M.lingua else None}
    except SystemExit: r = {} if M.ganhou() else {'motivo': 'O programa se encerrou antes do fim.'}
    except BaseException as e: r = explicar(e, codigo)
    finally: sys.settrace(None); sys.stdout = velho
    r['ok'] = not ('motivo' in r or 'erro' in r); r['quadros'] = M.quadros; r['texto'] = M.texto; return r

def rodar(nivel, codigo):
    nivel = json.loads(nivel); fora = None
    if '___' in codigo: fora = {'motivo': 'Troque os espaços ___ pelo que falta.', 'linha': next(i for i, l in enumerate(codigo.split('\n'), 1) if '___' in l)}
    elif nivel.get('exige'):
        try:
            nos = {type(n).__name__ for n in ast.walk(ast.parse(codigo))}
            falta = [t for t, op in nivel['exige'] if not any(o in nos for o in op.split('|'))]
            if falta: fora = {'motivo': f'Esta aula é para treinar {falta[0]}. Use no seu código.'}
        except SyntaxError: pass
    if fora:
        m = Mundo(nivel, nivel['mapas'][0]); return json.dumps([{**fora, 'ok': False, 'quadros': m.quadros, 'texto': []}])
    return json.dumps([um(nivel, m, codigo) for m in nivel['mapas']])
`;
// Prepara o Python e devolve rodar(nivel, codigo) -> [{ ok, motivo?, erro?, dica?, linha?, quadros, texto }], um por mapa de teste.
export function ligarMotor(py) { py.runPython(MOTOR); const f = py.globals.get('rodar'); return (nivel, codigo) => JSON.parse(f(JSON.stringify(nivel), codigo)); }

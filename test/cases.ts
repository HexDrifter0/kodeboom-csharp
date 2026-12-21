// Broken / fixed / wrong solutions per level (Spanish source), shared by the level and locale tests.
import { LEVELS } from '../src/levels';

const S = (id: string) => LEVELS.find((l) => l.id === id)!.starter;
const rep = (id: string, a: string, b: string) => {
  const s = S(id);
  if (!s.includes(a)) throw new Error(`${id}: ${a}`);
  return s.replace(a, b);
};
const HEROE = S('clases').slice(S('clases').indexOf('class Heroe'));
const CURAR = (body: string) => HEROE.replace('    public void Recibir', `    public void Curar(int n)\n    {\n${body}    }\n\n    public void Recibir`);
const SHOP = S('proyecto').split('Objeto? cosa')[0];
const REC = 'record Objeto(string Nombre, int Precio);\n';
const comprar = (cond: string) => `int Comprar(int oro, params string[] nombres)\n{\n    foreach (string n in nombres)\n    {\n        Objeto? o = Buscar(n);\n        if (${cond})\n        {\n            throw new Exception("no te llega");\n        }\n        oro -= o.Precio;\n    }\n    return oro;\n}\n\n`;

export const CASES: Record<string, { broken: string; fixed: string; wrong?: string }> = {
  hola: { broken: rep('hola', 'mundo");', 'mundo);'), fixed: 'Console.WriteLine("Hola, Kodeboom");\n', wrong: 'Console.WriteLine("Hola Kodeboom");\n' },
  variables: {
    broken: rep('variables', 'int vidas = 3;', 'int vidas = 3'),
    fixed: rep('variables', 'int oro = 10;\n', 'int oro = 10;\noro += 5;\n'),
    wrong: rep('variables', 'int oro = 10;', 'int oro = 15;'),
  },
  tipos: {
    broken: rep('tipos', 'int puntos = 15;', 'int puntos = "15";'),
    fixed: 'int puntos = 15;\nint partidas = 2;\ndouble media = (double)puntos / partidas;\nConsole.WriteLine("Media: " + media);\n',
    wrong: 'int puntos = 15;\nint partidas = 2;\ndouble media = puntos / partidas;\nConsole.WriteLine("Media: " + media);\n',
  },
  texto: {
    broken: rep('texto', 'Length', 'Lenght'),
    fixed: 'string nombre = "Boomy";\nConsole.WriteLine(nombre.ToUpper() + " tiene " + nombre.Length + " letras");\n',
    wrong: 'string nombre = "Boomy";\nConsole.WriteLine("BOOMY tiene 5 letras");\n',
  },
  decisiones: {
    broken: rep('decisiones', 'vidas == 0', 'vidas = 0'),
    fixed: 'int vidas = 1;\nif (vidas == 0)\n{\n    Console.WriteLine("Game over");\n}\nelse if (vidas == 1)\n{\n    Console.WriteLine("Última vida");\n}\nelse\n{\n    Console.WriteLine("Sigue jugando");\n}\n',
    wrong: 'int vidas = 1;\nif (vidas == 0)\n{\n    Console.WriteLine("Game over");\n}\nelse\n{\n    Console.WriteLine("Última vida");\n}\n',
  },
  bucles: {
    broken: rep('bucles', 'i <= 3; i++)', 'i <= 3; )'),
    fixed: 'int total = 0;\nfor (int i = 1; i <= 10; i++)\n{\n    total += i;\n}\nConsole.WriteLine("Total: " + total);\n',
    wrong: 'int total = 0;\nfor (int i = 1; i < 10; i++)\n{\n    total += i;\n}\nConsole.WriteLine("Total: " + total);\n',
  },
  arrays: {
    broken: rep('arrays', 'int i = 2;', 'int i = 3;'),
    fixed: 'int[] puntos = { 120, 80, 300 };\nint mejor = 0;\nforeach (int p in puntos)\n{\n    if (p > mejor)\n    {\n        mejor = p;\n    }\n}\nConsole.WriteLine("Récord: " + mejor);\n',
    wrong: 'int[] puntos = { 120, 80, 300 };\nConsole.WriteLine("Récord: " + puntos.Max());\n',
  },
  metodos: {
    broken: rep('metodos', 'Doble(21)', 'Doble()'),
    fixed: S('metodos') + '\nint Area(int ancho, int alto)\n{\n    return ancho * alto;\n}\n',
    wrong: S('metodos') + '\nint Area(int ancho, int alto)\n{\n    return ancho + alto;\n}\n',
  },
  excepciones: {
    broken: rep('excepciones', '"42"', '"diez"'),
    fixed: 'string texto = "diez";\ntry\n{\n    int n = int.Parse(texto);\n    Console.WriteLine(n + 1);\n}\ncatch (FormatException)\n{\n    Console.WriteLine("Eso no es un número");\n}\n',
    wrong: 'string texto = "42";\nConsole.WriteLine("Eso no es un número");\n',
  },
  listas: {
    broken: rep('listas', 'puntos[2]', 'puntos[3]'),
    fixed: 'List<int> puntos = new() { 120, 80, 300 };\npuntos.Add(50);\nint total = 0;\nforeach (int p in puntos)\n{\n    total += p;\n}\nConsole.WriteLine("Total: " + total);\n',
    wrong: 'List<int> puntos = new() { 120, 80, 300 };\nint total = 0;\nforeach (int p in puntos)\n{\n    total += p;\n}\nConsole.WriteLine("Total: " + total);\n',
  },
  diccionarios: {
    broken: rep('diccionarios', 'int espadas = inv["espada"];', 'int espadas = inv["espada"];\nint pociones = inv["pocion"];'),
    fixed: 'Dictionary<string, int> inv = new();\nstring[] botin = { "oro", "gema", "oro" };\nforeach (string cosa in botin)\n{\n    inv[cosa] = inv.GetValueOrDefault(cosa) + 1;\n}\nConsole.WriteLine("Oro: " + inv["oro"]);\n',
    wrong: 'Dictionary<string, int> inv = new();\ninv["oro"] = 2;\nConsole.WriteLine("Oro: " + inv["oro"]);\n',
  },
  clases: {
    broken: rep('clases', 'h.Recibir(3);', 'h.vida = 99;'),
    fixed: S('clases').split('class Heroe')[0] + CURAR('        vida += n;\n        if (vida > 10)\n        {\n            vida = 10;\n        }\n'),
    wrong: S('clases').split('class Heroe')[0] + CURAR('        vida += n;\n'),
  },
  proyecto: {
    broken: rep('proyecto', 'Buscar("espada")', 'Buscar("dragon")'),
    fixed: SHOP + comprar('o == null || o.Precio > oro') + 'Console.WriteLine(Comprar(60, "espada"));\n\n' + REC,
    wrong: SHOP + comprar('o == null') + 'Console.WriteLine(Comprar(60, "espada"));\n\n' + REC,
  },
};

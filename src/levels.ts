// The C# course. Each level: working code -> break it on purpose -> fix it / build something.
import type { RunResult } from './cs-core';
import { friendly } from './errors';

export interface Stage {
  goal: string;
  check?: string; // C# expression run after the learner's top-level code; its value (as text, bools as true/false) lands in result.check
  pass: (r: RunResult, code: string) => boolean;
  win: string;
  nudge?: (r: RunResult, code: string) => Nudge;
  nudges?: string[]; // hint texts (Spanish source; translated in locales/)
}
export type Nudge = { i: number; v?: Record<string, string | number> } | null;
const N = (i: number, v?: Record<string, string | number>): Nudge => ({ i, v });

// ---- code words per language (see the JS course for the idea) ----
// tok() translates Spanish words in code, inputs and expected outputs with the
// current language's map. Checks use the same map, so levels stay solvable.
let CODE: Record<string, string> = {};
let CODE_RE: RegExp | null = null;
export function setCodeMap(map: Record<string, string>): void {
  CODE = map;
  const keys = Object.keys(map).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  CODE_RE = keys.length ? new RegExp(`(?<![\\p{L}\\p{N}_])(?:${keys.join('|')})(?![\\p{L}\\p{N}_])`, 'gu') : null;
}
export const tok = (s: string): string => (CODE_RE ? s.replace(CODE_RE, (m) => CODE[m] ?? m) : s);

export interface Level {
  id: string;
  n: number;
  title: string;
  tag: string;
  learn: string[];
  starter: string;
  breakIt: Stage;
  fixIt: Stage;
  final?: boolean;
}

const kind = (r: RunResult) => (r.error ? friendly(r.error).kind : null);
const ok = (r: RunResult) => !r.error;
const outs = (r: RunResult) => r.logs.filter((l) => l.level === 'log').map((l) => l.text.trim());
const has = (r: RunResult, t: string) => outs(r).includes(t);
const last = (r: RunResult) => outs(r).at(-1);
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const noComments = (c: string) => c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const L = (o: Omit<Level, 'n'>) => o;

export const LEVELS: Level[] = [
  L({
    id: 'hola', title: 'Hola, C#', tag: 'Console.WriteLine',
    learn: ['En C# moderno puedes escribir las órdenes tal cual, sin clases alrededor: el programa se ejecuta de arriba abajo.', '`Console.WriteLine("hola");` saca texto por la consola. Los textos van entre comillas dobles y la línea acaba en punto y coma.'],
    starter: 'Console.WriteLine("Hola, mundo");\n',
    breakIt: {
      goal: 'Rómpelo: borra las comillas del final de "Hola, mundo" y dale a Ejecutar.',
      pass: (r) => kind(r) === 'unclosed-string',
      win: '¡Primer crash! Fíjate: C# ni lo ha ejecutado. Compila primero y te para antes de empezar.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que la consola diga exactamente: Hola, Kodeboom',
      pass: (r) => ok(r) && has(r, tok('Hola, Kodeboom')),
      win: 'Tu primer programa en C#. El de Unity, media industria del videojuego y un montón de apps de empresa.',
      nudge: (r) => (ok(r) ? N(0) : null),
      nudges: ['Casi. Tiene que salir justo: Hola, Kodeboom'],
    },
  }),
  L({
    id: 'variables', title: 'Variables con tipo', tag: 'int string ;',
    learn: ['Al crear una variable le dices su tipo: `int vidas = 3;` o `string nombre = "Boomy";`. Después, para cambiarla, ya sin tipo: `vidas = 2;`', 'Con `$"..."` metes variables dentro de un texto: `$"{nombre} tiene {vidas} vidas"`. Y casi cada línea acaba en `;`.'],
    starter: 'string nombre = "Boomy";\nint vidas = 3;\nint oro = 10;\nConsole.WriteLine($"{nombre} {vidas} {oro}");\n',
    breakIt: {
      goal: 'Rómpelo: borra el ; del final de la línea int vidas = 3;',
      pass: (r) => kind(r) === 'missing-semicolon',
      win: 'El error más famoso de C# (y de Java, y de C...). Ya lo has visto una vez: la próxima lo pillas en un segundo.',
    },
    fixIt: {
      goal: 'Arréglalo y súmale 5 al oro con oro = oro + 5; (o oro += 5;). La última línea tiene que decir: Boomy 3 15',
      pass: (r, c) => ok(r) && last(r) === tok('Boomy 3 15') && new RegExp(`\\b${tok('oro')}\\s*(=\\s*${tok('oro')}\\s*\\+|\\+=)`).test(noComments(c)),
      win: 'Crear con tipo, cambiar sin tipo. Así se mueven las variables en C#.',
      nudge: (r) => (!ok(r) ? null : last(r) === tok('Boomy 3 15') ? N(1) : N(0, { got: last(r) ?? '' })),
      nudges: ['La última línea dice "{got}". Tiene que decir: Boomy 3 15', 'Sale bien, pero cambia el oro sumando: oro = oro + 5; o oro += 5;'],
    },
  }),
  L({
    id: 'tipos', title: 'Tipos que no se mezclan', tag: 'int double',
    learn: ['`int` es un número entero, `double` uno con decimales, `string` un texto y `bool` un sí/no (true o false).', 'C# no cuela un tipo por otro: `int puntos = "150";` no compila. Y ojo: `15 / 2` entre enteros da 7 (se comen los decimales). Con `15 / 2.0` da 7.5.'],
    starter: 'int puntos = 15;\nint partidas = 2;\nConsole.WriteLine("Media: " + puntos / partidas);\n',
    breakIt: {
      goal: 'Rómpelo: cambia int puntos = 15; por int puntos = "15";',
      pass: (r) => kind(r) === 'incompatible',
      win: '"15" con comillas es un texto, no un número. C# lo pilla antes de ejecutar nada.',
    },
    fixIt: {
      goal: 'Arréglalo y guarda la media en una variable double media para que la consola diga: Media: 7.5',
      pass: (r, c) => ok(r) && has(r, tok('Media: 7.5')) && new RegExp(`double\\s+${tok('media')}\\b`).test(noComments(c)),
      win: 'Ya sabes por qué tu media salía 7: entero entre entero, entero. Un clásico de examen.',
      nudge: (r, c) => (!ok(r) ? null : has(r, tok('Media: 7')) ? N(0) : !new RegExp(`double\\s+${tok('media')}\\b`).test(noComments(c)) ? N(1) : N(2)),
      nudges: ['Sale 7: la división se hace entre enteros ANTES de guardarla. Divide entre 2.0, o convierte uno: (double)puntos / partidas.', 'Guárdalo en una variable: double media = ...;', 'Tiene que salir: Media: 7.5'],
    },
  }),
  L({
    id: 'texto', title: 'Textos con superpoderes', tag: 'string .Length',
    learn: ['Un `string` trae cosas útiles: `nombre.Length` te dice cuántas letras tiene (sin paréntesis, es una propiedad) y `nombre.ToUpper()` lo pasa a mayúsculas (con paréntesis, es un método).', 'En C# todo eso va en PascalCase, con la primera letra en mayúscula: `Length`, `ToUpper`, `WriteLine`.'],
    starter: 'string nombre = "Boomy";\nConsole.WriteLine(nombre.Length);\n',
    breakIt: {
      goal: 'Rómpelo: escríbelo mal, cambia Length por Lenght',
      pass: (r) => kind(r) === 'undefined-member',
      win: 'Una letra cambiada y C# no encuentra nada con ese nombre. En el examen esto pasa más de lo que crees.',
    },
    fixIt: {
      goal: 'Arréglalo y haz que diga exactamente: BOOMY tiene 5 letras (con ToUpper() y Length, sin escribir el 5 a mano)',
      pass: (r, c) => ok(r) && has(r, tok('BOOMY tiene 5 letras')) && /ToUpper\s*\(/.test(noComments(c)) && /\.Length\b/.test(noComments(c)),
      win: 'Textos dominados. Contains, Replace, Substring y compañía funcionan igual.',
      nudge: (r, c) => (!ok(r) ? null : !/ToUpper\s*\(/.test(noComments(c)) || !/\.Length\b/.test(noComments(c)) ? N(0) : N(1, { got: last(r) ?? '' })),
      nudges: ['Usa nombre.ToUpper() y nombre.Length en vez de escribirlo a mano.', 'Sale "{got}". Tiene que salir: BOOMY tiene 5 letras'],
    },
  }),
  L({
    id: 'decisiones', title: 'Decisiones', tag: 'if else ==',
    learn: ['`if (vidas == 0) { ... } else { ... }`: si la condición es verdad, se ejecuta la primera parte; si no, la del else.', '`=` guarda un valor y `==` compara. C# es estricto y no te deja usar el que no toca dentro de un if.'],
    starter: 'int vidas = 0;\nif (vidas == 0)\n{\n    Console.WriteLine("Game over");\n}\nelse\n{\n    Console.WriteLine("Sigue jugando");\n}\n',
    breakIt: {
      goal: 'Rómpelo: cambia el == del if por un solo =',
      pass: (r) => kind(r) === 'assign-in-if',
      win: 'En otros lenguajes este fallo se cuela y te vuelve loco. C# te lo para en la puerta.',
    },
    fixIt: {
      goal: 'Arréglalo, pon vidas = 1 y añade un else if para que con 1 vida diga: Última vida',
      pass: (r, c) => ok(r) && has(r, tok('Última vida')) && /else\s+if/.test(noComments(c)),
      win: 'if, else if, else. Con esto ya puedes hacer la lógica de cualquier juego.',
      nudge: (r, c) => (!ok(r) ? null : !/else\s+if/.test(noComments(c)) ? N(0) : N(1)),
      nudges: ['Te falta un else if (vidas == 1) { ... } entre el if y el else.', 'Con vidas = 1 tiene que salir: Última vida'],
    },
  }),
  L({
    id: 'bucles', title: 'Bucles', tag: 'for while',
    learn: ['`for (int i = 1; i <= 3; i++) { ... }` repite: empieza en 1, sigue mientras i <= 3, y suma 1 en cada vuelta.', 'Si nada cambia la condición, el bucle no acaba nunca. Kodeboom lo corta para que no se te cuelgue el navegador.'],
    starter: 'for (int i = 1; i <= 3; i++)\n{\n    Console.WriteLine("Ronda " + i);\n}\n',
    breakIt: {
      goal: 'Rómpelo: borra el i++ del for (deja el ; de antes) y dale a Ejecutar.',
      pass: (r) => kind(r) === 'output' || kind(r) === 'timeout',
      win: '¡Bucle infinito! i se queda en 1 para siempre. Sin el freno de Kodeboom, adiós pestaña.',
    },
    fixIt: {
      goal: 'Arréglalo: suma con un for los números del 1 al 10 en una variable total y que diga: Total: 55',
      pass: (r, c) => ok(r) && has(r, tok('Total: 55')) && /\b(for|while)\b/.test(noComments(c)) && !/55/.test(noComments(c)),
      win: 'El for es el pan de cada día. Lo vas a escribir miles de veces.',
      nudge: (r) => (ok(r) ? N(0, { got: last(r) ?? '' }) : null),
      nudges: ['Sale "{got}". ¿Llega i hasta el 10? Usa i <= 10. Tiene que salir: Total: 55'],
    },
  }),
  L({
    id: 'arrays', title: 'Arrays', tag: 'int[] foreach',
    learn: ['`int[] puntos = { 120, 80, 300 };` guarda varios valores. `puntos[0]` es el primero: se cuenta desde 0.', '`puntos.Length` te dice cuántos hay, y `foreach (int p in puntos)` los recorre uno a uno. Un array no cambia de tamaño.'],
    starter: 'int[] puntos = { 120, 80, 300 };\nint i = 2;\nConsole.WriteLine(puntos[i]);\n',
    breakIt: {
      goal: 'Rómpelo: cambia int i = 2; por int i = 3; y pide una posición que no existe.',
      pass: (r) => kind(r) === 'array-index',
      win: 'IndexOutOfRangeException: la forma elegante de C# de decir "ahí no hay nada".',
    },
    fixIt: {
      goal: 'Arréglalo: recorre el array con un foreach (o un for) y saca la puntuación más alta, que diga: Récord: 300',
      pass: (r, c) => ok(r) && has(r, tok('Récord: 300')) && /\b(foreach|for)\b/.test(noComments(c)) && !/"[^"]*300/.test(noComments(c)) && !/\.Max\s*\(/.test(noComments(c)),
      win: 'Recorrer y quedarte con el mejor. Así funciona cualquier ranking. (Sí, puntos.Max() existe. Pero ahora sabes lo que hace por dentro.)',
      nudge: (r, c) => (!ok(r) ? null : !/\b(foreach|for)\b/.test(noComments(c)) || /\.Max\s*\(/.test(noComments(c)) ? N(0) : N(1, { got: last(r) ?? '' })),
      nudges: ['Usa un foreach para recorrer puntos y guarda el mayor en una variable (if (p > mejor) mejor = p;). Sin .Max(), que es trampa.', 'Sale "{got}". Tiene que salir: Récord: 300'],
    },
  }),
  L({
    id: 'metodos', title: 'Métodos', tag: 'int Doble(int n)',
    learn: ['Un método es un trozo de código con nombre: `int Doble(int n) { return n * 2; }`. El `int` de delante es lo que devuelve.', 'Para usarlo le pasas lo que pide: `Doble(21)`. Si pide un parámetro y no le pasas ninguno, no compila.'],
    starter: 'Console.WriteLine(Doble(21));\n\nint Doble(int n)\n{\n    return n * 2;\n}\n',
    breakIt: {
      goal: 'Rómpelo: llama a Doble() sin pasarle nada.',
      pass: (r) => kind(r) === 'wrong-args',
      win: 'C# mira que cada llamada encaje con la firma del método. Nada de sorpresas en tiempo de ejecución.',
    },
    fixIt: {
      goal: 'Arréglalo y crea int Area(int ancho, int alto) que devuelva ancho por alto. Lo pruebo con Area(7, 6).',
      check: 'Area(7, 6)',
      pass: (r) => ok(r) && r.check === '42',
      win: 'Métodos con parámetros y return. La base de todo lo que viene.',
      nudge: (r) => (ok(r) ? N(0, { got: String(r.check ?? '') }) : null),
      nudges: ['Area(7, 6) devuelve {got}. Tiene que devolver 42 (ancho * alto).'],
    },
  }),
  L({
    id: 'excepciones', title: 'Excepciones', tag: 'try catch',
    learn: ['Cuando algo sale mal en marcha, C# lanza una excepción y el programa para. `int.Parse("42")` convierte texto en número, pero con "diez" explota.', '`try { ... } catch (FormatException) { ... }` atrapa el golpe: si lo de dentro del try falla, se ejecuta el catch y el programa sigue.'],
    starter: 'string texto = "42";\nint n = int.Parse(texto);\nConsole.WriteLine(n + 1);\n',
    breakIt: {
      goal: 'Rómpelo: cambia "42" por "diez".',
      pass: (r) => kind(r) === 'number-format',
      win: 'FormatException. Compila perfecto y revienta en marcha: lo peor de los dos mundos.',
    },
    fixIt: {
      goal: 'Arréglalo sin quitar "diez": mete el int.Parse en un try/catch que diga: Eso no es un número',
      pass: (r, c) => ok(r) && has(r, tok('Eso no es un número')) && /\btry\b/.test(noComments(c)) && /\bcatch\b/.test(noComments(c)) && c.includes(`"${tok('diez')}"`),
      win: 'Programas que no se caen al primer dato raro. Eso es lo que separa un ejercicio de una app. (Pista pro: int.TryParse hace lo mismo sin excepciones.)',
      nudge: (r, c) => (!ok(r) ? null : !/\btry\b/.test(noComments(c)) ? N(0) : N(1)),
      nudges: ['Pon try { ... } alrededor del int.Parse y un catch (FormatException) { ... } detrás.', 'En el catch tiene que salir: Eso no es un número'],
    },
  }),
  L({
    id: 'listas', title: 'Listas que crecen', tag: 'List<int>',
    learn: ['`List<int> puntos = new() { 120, 80, 300 };` es una lista que crece: `puntos.Add(50)` mete uno más.', '`puntos[0]` saca el primero y `puntos.Count` dice cuántos hay (en los arrays era Length; en las listas, Count).'],
    starter: 'List<int> puntos = new() { 120, 80, 300 };\nConsole.WriteLine(puntos[2]);\n',
    breakIt: {
      goal: 'Rómpelo: pide puntos[3].',
      pass: (r) => kind(r) === 'list-index',
      win: 'Mismo fallo que con el array, distinta excepción: ArgumentOutOfRangeException. Tres cosas = posiciones 0, 1 y 2.',
    },
    fixIt: {
      goal: 'Arréglalo: añade un 50 con Add y suma toda la lista con un foreach, que diga: Total: 550',
      pass: (r, c) => ok(r) && has(r, tok('Total: 550')) && /\.Add\s*\(\s*50\s*\)/.test(noComments(c)) && /\b(foreach|for)\b/.test(noComments(c)),
      win: 'List<T>: lo que vas a usar en el 90% de tus programas C#.',
      nudge: (r, c) => (!ok(r) ? null : !/\.Add\s*\(\s*50\s*\)/.test(noComments(c)) ? N(0) : !/\b(foreach|for)\b/.test(noComments(c)) ? N(1) : N(2, { got: last(r) ?? '' })),
      nudges: ['Te falta puntos.Add(50);', 'Suma con un foreach: foreach (int p in puntos) { total += p; }', 'Sale "{got}". Tiene que salir: Total: 550'],
    },
  }),
  L({
    id: 'diccionarios', title: 'Diccionarios', tag: 'Dictionary',
    learn: ['Un `Dictionary<string, int>` guarda pares clave → valor: `inv["espada"] = 1;` y `inv["espada"]` te da 1.', 'Si pides una clave que no está, `inv["pocion"]` revienta. `inv.GetValueOrDefault("pocion")` te da 0 en vez de explotar.'],
    starter: 'Dictionary<string, int> inv = new();\ninv["espada"] = 1;\nint espadas = inv["espada"];\nConsole.WriteLine("Espadas: " + espadas);\n',
    breakIt: {
      goal: 'Rómpelo: añade int pociones = inv["pocion"]; (no hay pociones en el diccionario).',
      pass: (r) => kind(r) === 'key-not-found',
      win: 'KeyNotFoundException. C# prefiere gritar a darte un valor inventado.',
    },
    fixIt: {
      goal: 'Arréglalo con GetValueOrDefault y cuenta el botín: recorre string[] botin = { "oro", "gema", "oro" } sumando 1 a cada cosa en el diccionario, y que diga: Oro: 2',
      pass: (r, c) => ok(r) && has(r, tok('Oro: 2')) && /GetValueOrDefault|TryGetValue|ContainsKey/.test(noComments(c)) && /\b(foreach|for)\b/.test(noComments(c)),
      win: 'Contar cosas con un diccionario. Lo usarás para votos, inventarios, palabras... de todo.',
      nudge: (r, c) => (!ok(r) ? null : !/GetValueOrDefault|TryGetValue|ContainsKey/.test(noComments(c)) ? N(0) : N(1, { got: last(r) ?? '' })),
      nudges: ['Para sumar sin reventar: inv[cosa] = inv.GetValueOrDefault(cosa) + 1;', 'Sale "{got}". Tiene que salir: Oro: 2'],
    },
  }),
  L({
    id: 'clases', title: 'Clases y objetos', tag: 'class private',
    learn: ['Una clase es un molde: `class Heroe { private int vida; ... }`. Con `new Heroe("Boomy", 10)` creas un objeto de ese molde. Las clases van debajo de tu código.', '`private` significa que solo la propia clase toca ese dato. Desde fuera se usa con métodos y propiedades públicas, como `h.Recibir(3)` o `h.Vida`.'],
    starter: 'Heroe h = new Heroe("Boomy", 10);\nh.Recibir(3);\nConsole.WriteLine(h.Vida);\n\nclass Heroe\n{\n    private string nombre;\n    private int vida;\n\n    public Heroe(string nombre, int vida)\n    {\n        this.nombre = nombre;\n        this.vida = vida;\n    }\n\n    public int Vida => vida;\n\n    public void Recibir(int danio)\n    {\n        vida -= danio;\n    }\n}\n',
    breakIt: {
      goal: 'Rómpelo: desde arriba, cambia la vida a pelo con h.vida = 99;',
      pass: (r) => kind(r) === 'private-access',
      win: 'Encapsulación: la clase no deja que nadie le toque la vida por la puerta de atrás. Ni tú.',
    },
    fixIt: {
      goal: 'Arréglalo y añade a Heroe un método public void Curar(int n) que sume vida sin pasar nunca de 10. Lo pruebo con varios héroes.',
      check: 'new Func<int>(() => { var x = new Heroe("a", 4); x.Curar(3); var y = new Heroe("b", 8); y.Curar(5); return x.Vida * 100 + y.Vida; })()',
      pass: (r) => ok(r) && r.check === '710',
      win: 'Objetos con sus reglas dentro. Así se construyen los programas C# de verdad (y los scripts de Unity).',
      nudge: (r) => (ok(r) ? N(0) : null),
      nudges: ['Curar tiene que sumar n a vida y, si pasa de 10, dejarla en 10 (if (vida > 10) vida = 10;).'],
    },
  }),
  L({
    id: 'proyecto', title: 'Proyecto: la tienda del héroe', tag: 'todo junto', final: true,
    learn: ['Proyecto final: una tienda con records, listas, métodos y excepciones. Todo lo que has roto hasta ahora, junto.', '`Buscar` devuelve el objeto o null si no existe (por eso es `Objeto?`, con interrogación). Tu trabajo: que `Comprar` sea a prueba de bombas.'],
    starter: 'List<Objeto> tienda = new() { new("espada", 30), new("pocion", 5), new("escudo", 20) };\n\nObjeto? Buscar(string nombre)\n{\n    foreach (Objeto o in tienda)\n    {\n        if (o.Nombre == nombre)\n        {\n            return o;\n        }\n    }\n    return null;\n}\n\nObjeto? cosa = Buscar("espada");\nConsole.WriteLine(cosa.Nombre + " " + cosa.Precio);\n\nrecord Objeto(string Nombre, int Precio);\n',
    breakIt: {
      goal: 'Rómpelo: busca algo que la tienda no tiene, como "dragon".',
      pass: (r) => kind(r) === 'null-ref',
      win: 'Buscar devolvió null y cosa.Nombre explotó. Ahora haz que la tienda no se caiga.',
    },
    fixIt: {
      goal: 'Crea int Comprar(int oro, params string[] nombres): resta el precio de cada objeto y devuelve el oro que queda. Si un objeto no existe o no te llega el oro, lanza una excepción (throw new Exception("no te llega")).',
      check: 'new Func<string>(() => { string s = Comprar(60, "espada", "escudo") + ","; try { Comprar(20, "espada"); s += "no"; } catch (Exception) { s += "si"; } try { Comprar(99, "dragon"); s += ",no"; } catch (Exception) { s += ",si"; } return s; })()',
      pass: (r, c) => ok(r) && r.check === '10,si,si' && /\bthrow\s+new\b/.test(noComments(c)),
      win: '¡Proyecto terminado! Has roto C# de todas las formas y lo has arreglado siempre. Ya hablas C#.',
      nudge: (r) => {
        if (r.error && friendly(r.error).kind === 'check-missing') return N(0);
        if (r.error || r.check === undefined) return null;
        const c = String(r.check ?? '').split(',');
        if (c[0] !== '10') return N(1, { got: c[0] ?? '' });
        if (c[1] !== 'si') return N(2);
        return N(3);
      },
      nudges: ['Falta int Comprar(int oro, params string[] nombres).', 'Comprar(60, "espada", "escudo") da {got}. Tiene que dar 10 (60 - 30 - 20).', 'Con 20 de oro y una espada (30) tiene que lanzar una excepción.', 'Si el objeto no existe (dragon), tiene que lanzar una excepción tuya (throw new ...) en vez de reventar con null.'],
    },
  }),
].map((l, i) => ({ ...l, n: i + 1 }));

// ---- translation overlay ----
export interface LevelText {
  title: string;
  tag: string;
  learn: string[];
  breakGoal: string;
  breakWin: string;
  fixGoal: string;
  fixWin: string;
  breakNudges?: string[];
  fixNudges?: string[];
}
export type LevelsPack = Record<string, LevelText>;

export function textOf(l: Level): LevelText {
  return {
    title: l.title, tag: l.tag, learn: l.learn,
    breakGoal: l.breakIt.goal, breakWin: l.breakIt.win, fixGoal: l.fixIt.goal, fixWin: l.fixIt.win,
    ...(l.breakIt.nudges ? { breakNudges: l.breakIt.nudges } : {}),
    ...(l.fixIt.nudges ? { fixNudges: l.fixIt.nudges } : {}),
  };
}

export function localizeLevels(pack: LevelsPack | null, code: Record<string, string>): Level[] {
  setCodeMap(code);
  return LEVELS.map((l) => {
    const t = pack?.[l.id] ?? textOf(l);
    const st = (s: Stage, goal: string, win: string, nudges?: string[]): Stage => ({
      ...s, goal, win, check: s.check && tok(s.check), nudges: nudges ?? s.nudges,
    });
    return {
      ...l, title: t.title, tag: t.tag, learn: t.learn, starter: tok(l.starter),
      breakIt: st(l.breakIt, t.breakGoal, t.breakWin, t.breakNudges),
      fixIt: st(l.fixIt, t.fixGoal, t.fixWin, t.fixNudges),
    };
  });
}

export function nudgeText(st: Stage, n: Nudge): string | null {
  if (!n) return null;
  const s = st.nudges?.[n.i];
  return s ? s.replace(/\{(\w+)\}/g, (m, k: string) => (n.v && k in n.v ? String(n.v[k]) : m)) : null;
}

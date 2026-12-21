// Friendly "colega" error engine for C#: maps real Roslyn diagnostics (CSxxxx) / .NET exceptions to a friendly line + hint.
// The real error is always shown too (small), so people learn to read it.

export interface RawError {
  name: string;
  message: string;
  line?: number;
}

export interface FriendlyError {
  kind: string;
  title: string;
  hint: string;
  real: string;
  line?: number;
}

type M = RegExpMatchArray | null;
interface Rule {
  kind: string;
  test: (e: RawError) => RegExpMatchArray | boolean | null;
  vars?: (m: M, e: RawError) => Record<string, string>;
}

export interface ErrText {
  title: string;
  hint: string;
  [variant: string]: string;
}
export type ErrPack = Record<string, ErrText>;

// Spanish is the source. Other languages come in through setErrorPack().
export const ES_ERRORS: ErrPack = {
  timeout: { title: 'Boom. Tu programa se ha quedado colgado y he tenido que pararlo.', hint: 'Lo normal: un while o un for que nunca acaba. ¿Cambia la variable de la condición en cada vuelta?' },
  output: { title: 'Tu programa está escribiendo sin parar. He cortado la manguera.', hint: 'Seguramente un bucle con un Console.WriteLine dentro que no acaba nunca (¿te falta el i++?).' },
  'stack-overflow': { title: 'Un método que se llama a sí mismo sin parar. Se ha llenado la pila y .NET se ha caído entero.', hint: 'Todo método recursivo necesita un caso en el que NO se llama a sí mismo (if (n <= 1) return 1;). He arrancado un C# nuevo para ti.' },
  'not-available': { title: 'Eso no está disponible en Kodeboom.', hint: 'Aquí tienes el C# de clase: System, listas, diccionarios, LINQ. Archivos, red, hilos, reflexión y las puertas traseras al navegador están cerrados.' },
  'check-missing': { title: 'No encuentro lo que pide el reto: {name}.', hint: 'Créalo con ese nombre exacto (las mayúsculas cuentan). Lo pruebo yo desde fuera, así que tiene que existir.' },
  'unclosed-string': { title: 'Te has dejado unas comillas abiertas. Un texto empieza con " y acaba con ".', hint: 'Busca el texto de esa línea y cierra las comillas.' },
  'missing-semicolon': { title: 'Falta un punto y coma. En C# casi cada línea acaba en ;', hint: 'Mira el final de la línea marcada (o la de justo antes) y pon el ;' },
  'unclosed-paren': { title: 'Has abierto un paréntesis y no lo cierras.', hint: 'Cada ( necesita su ). Mira el final de la línea marcada.' },
  'unclosed-brace': { title: 'Se ha acabado el archivo y queda una llave { sin cerrar.', hint: 'Cada { necesita su }. Cuenta las del if, el for, el método y la clase.' },
  syntax: { title: 'C# no entiende cómo está escrita esa línea.', hint: 'Suele ser algo que sobra o falta: un punto y coma, un paréntesis, una llave. El mensaje de abajo dice qué esperaba.' },
  'assign-in-if': { title: 'En el if has puesto = (guardar) en vez de == (comparar).', hint: 'Para preguntar "¿es igual?" se usan dos: if (x == 1) {' },
  'not-boolean': { title: 'Un if o un while necesita un sí o un no (bool), y le estás dando un {got}.', hint: 'Pon una comparación: x > 0, x == 3, texto.Length == 0...' },
  incompatible: { title: 'Ahí va un {want}, y le estás dando un {got}. C# no convierte eso solo.', hint: 'Los tipos en C# no se negocian. Para texto a número: int.Parse(t). Para número a texto: n.ToString() o $"{n}".' },
  lossy: { title: 'Intentas meter un {got} en un {want} y se perderían datos (los decimales, por ejemplo).', hint: 'Si de verdad quieres cortar, conviértelo a mano: (int)x. Si no, usa double.' },
  'undefined-var': { title: 'Estás usando {name}, pero no existe aquí (o no lo has escrito igual).', hint: 'Mira cómo se escribe. En C# las mayúsculas cuentan: vidas no es Vidas. Y una variable solo vive dentro de las llaves donde la creas.' },
  'undefined-member': { title: '{type} no tiene nada que se llame {name}.', hint: 'Mira cómo se escribe, letra a letra. En C# los métodos y propiedades van en PascalCase: ToUpper(), Length, WriteLine.' },
  'undefined-class': { title: 'C# no conoce ningún tipo que se llame {name}.', hint: 'Mira cómo se escribe (con mayúscula). Las listas son List<int> y los diccionarios Dictionary<string, int>.' },
  'wrong-args': { title: 'A {fn}() no le estás pasando lo que pide.', hint: 'Mira la firma del método: cuántos parámetros tiene, de qué tipo y en qué orden.' },
  'missing-return': { title: 'El método promete devolver algo y hay un camino en el que no devuelve nada.', hint: 'Mira el final del método: le falta un return. Si no tiene que devolver nada, pon void.' },
  'already-defined': { title: 'Ya tienes una variable que se llama {name}. No puedes crearla dos veces.', hint: 'Para cambiarla, quita el tipo de delante: {name} = ...; (sin int, sin var).' },
  'not-initialized': { title: 'Usas {name} antes de darle ningún valor.', hint: 'Dale un valor al crearla: int {name} = 0;' },
  'readonly-assign': { title: '{name} es de solo lectura: no se puede cambiar desde ahí.', hint: 'Si tiene que cambiar, hazlo desde dentro de su clase (con un método), o quita el readonly / ponle un set.' },
  'private-access': { title: '{name} es private: desde fuera de su clase no se puede tocar.', hint: 'Esa es la idea: la clase protege sus datos. Usa un método o una propiedad pública de la clase.' },
  'non-static': { title: 'Para usar {name} hace falta un objeto: no es static.', hint: 'Crea un objeto con new y llámalo desde él, o ponle static.' },
  'bad-operand': { title: 'No se puede usar {op} entre un {a} y un {b}.', hint: 'Mira los tipos de los dos lados. A veces hay que convertir uno: int.Parse(texto) o numero.ToString().' },
  'div-zero-const': { title: 'Divides entre 0 a pelo. C# ni lo compila.', hint: 'Cambia el divisor por algo que no sea 0.' },
  'array-index': { title: 'Has pedido una posición que no existe (IndexOutOfRangeException).', hint: 'Las posiciones empiezan en 0: con 3 cosas son 0, 1 y 2. array.Length te dice cuántas hay.' },
  'list-index': { title: 'Has pedido una posición que no existe en la lista (ArgumentOutOfRangeException).', hint: 'Las posiciones empiezan en 0: con 3 cosas son 0, 1 y 2. lista.Count te dice cuántas hay.' },
  'key-not-found': { title: 'La clave "{key}" no está en el diccionario (KeyNotFoundException).', hint: 'Con dic[clave] la clave tiene que existir. Si puede faltar, usa dic.GetValueOrDefault(clave) o TryGetValue.' },
  'null-ref': { title: 'NullReferenceException: estás usando algo que vale null. Es como abrir un cajón que no existe.', hint: 'Mira qué vale null en esa línea. Una búsqueda que no encuentra nada suele devolver null: compruébalo con if (x == null).' },
  'div-zero': { title: 'Has dividido entre cero. Ni C#, ni tu profe de mates.', hint: 'Antes de dividir, comprueba que el divisor no es 0.' },
  'number-format': { title: 'int.Parse no puede convertir "{text}" en un número (FormatException).', hint: 'Solo funciona con dígitos, como "42". Si el texto puede venir mal, usa int.TryParse o mételo en un try/catch.' },
  'invalid-cast': { title: 'Ese cambio de tipo no cuela (InvalidCastException).', hint: 'Solo puedes convertir con (Tipo)x si el objeto de verdad es de ese tipo. Mira qué hay dentro.' },
  exception: { title: 'Tu programa ha lanzado una {name}: "{msg}".', hint: 'Una excepción sin atrapar para el programa en seco. Mira qué la provoca, o atrápala con try/catch.' },
  unknown: { title: 'Algo raro ha pasado y ni yo sé muy bien qué. Pasa hasta en las mejores familias.', hint: 'Deshaz lo último que cambiaste y prueba otra vez.' },
};

let TEXT: ErrPack = ES_ERRORS;
export function setErrorPack(p: ErrPack): void {
  TEXT = p;
}
const fillT = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (x, k: string) => v[k] ?? x);
const g1 = (k: string) => (m: M) => ({ [k]: m?.[1] ?? '' });
/** Compile error by Roslyn id (CS0103...), message after "CSxxxx: ". */
const cs = (ids: string, re: RegExp = /^/) => (e: RawError) => {
  if (e.name !== 'CompileError' || e.message.startsWith('KBCHECK ')) return null;
  const m = e.message.match(/^(CS\d{4}|KB\d{4}): ([\s\S]*)$/);
  return m && ids.split(' ').includes(m[1]) ? m[2].match(re) : null;
};
const rt = (re: RegExp) => (e: RawError) => (e.name === 'Exception' ? e.message.match(re) : null);
// Roslyn writes keywords for built-ins (int, string, bool): already what people write.
const q = (t = '') => t.replace(/^System\./, '');

export const RULES: Rule[] = [
  { kind: 'timeout', test: (e) => e.name === 'Timeout' },
  { kind: 'output', test: (e) => e.name === 'Output' },
  { kind: 'not-available', test: cs('KB0001 KB0002') },
  { kind: 'check-missing', test: (e) => (e.name === 'CompileError' && e.message.startsWith('KBCHECK ') ? (e.message.match(/'([^']+)'/) ?? true) : null), vars: g1('name') },
  { kind: 'unclosed-string', test: cs('CS1010 CS1039 CS8997') },
  { kind: 'missing-semicolon', test: (e) => cs('CS1002')(e) ?? cs('CS1003', /^Syntax error, ',' expected/)(e) },
  { kind: 'unclosed-paren', test: cs('CS1026') },
  { kind: 'unclosed-brace', test: cs('CS1513') },
  { kind: 'assign-in-if', test: cs('CS0029', /type 'int' to 'bool'/) },
  { kind: 'not-boolean', test: cs('CS0029', /type '([^']+)' to 'bool'/), vars: (m) => ({ got: q(m?.[1]) }) },
  { kind: 'lossy', test: cs('CS0266', /type '([^']+)' to '([^']+)'/), vars: (m) => ({ got: q(m?.[1]), want: q(m?.[2]) }) },
  { kind: 'incompatible', test: cs('CS0029', /type '([^']+)' to '([^']+)'/), vars: (m) => ({ got: q(m?.[1]), want: q(m?.[2]) }) },
  { kind: 'undefined-var', test: cs('CS0103', /name '([^']+)'/), vars: g1('name') },
  { kind: 'undefined-member', test: cs('CS1061 CS0117', /^'([^']+)' does not contain a definition for '([^']+)'/), vars: (m) => ({ type: q(m?.[1]), name: m?.[2] ?? '' }) },
  { kind: 'undefined-class', test: cs('CS0246', /name '([^']+)'/), vars: g1('name') },
  { kind: 'wrong-args', test: cs('CS7036 CS1501 CS1503 CS1729', /(?:of '(?:[\w.<>]+\.)?(\w+)\(|method '(\w+)'|'(\w+)' does not contain a constructor|Argument \d+)/), vars: (m) => ({ fn: m?.[1] ?? m?.[2] ?? m?.[3] ?? '' }) },
  { kind: 'missing-return', test: cs('CS0161') },
  { kind: 'already-defined', test: cs('CS0128 CS0136', /variable named '([^']+)'|'([^']+)'/), vars: (m) => ({ name: m?.[1] ?? m?.[2] ?? '' }) },
  { kind: 'not-initialized', test: cs('CS0165', /variable '([^']+)'/), vars: g1('name') },
  { kind: 'readonly-assign', test: cs('CS0191 CS0200 CS0272 CS1604 CS0131', /'([^']+)'/), vars: (m) => ({ name: (m?.[1] ?? '').split('.').at(-1) ?? '' }) },
  { kind: 'private-access', test: cs('CS0122', /'([^']+)'/), vars: (m) => ({ name: (m?.[1] ?? '').split('.').at(-1)?.replace(/\(.*$/, '') ?? '' }) },
  { kind: 'non-static', test: cs('CS0120', /'([^']+)'/), vars: (m) => ({ name: (m?.[1] ?? '').split('.').at(-1)?.replace(/\(.*$/, '') ?? '' }) },
  { kind: 'bad-operand', test: cs('CS0019', /Operator '([^']+)' cannot be applied to operands of type '([^']+)' and '([^']+)'/), vars: (m) => ({ op: m?.[1] ?? '', a: q(m?.[2]), b: q(m?.[3]) }) },
  { kind: 'div-zero-const', test: cs('CS0020') },
  { kind: 'syntax', test: (e) => e.name === 'CompileError' && /^CS1(?:0\d\d|5\d\d|6\d\d)\b|^CS8\d{3}\b/.test(e.message) },
  { kind: 'stack-overflow', test: rt(/StackOverflow/) },
  { kind: 'array-index', test: rt(/IndexOutOfRangeException/) },
  { kind: 'list-index', test: rt(/ArgumentOutOfRangeException/) },
  { kind: 'key-not-found', test: rt(/KeyNotFoundException(?:: [^,]*, (.*))?$/), vars: g1('key') },
  { kind: 'null-ref', test: rt(/NullReferenceException/) },
  { kind: 'div-zero', test: rt(/DivideByZeroException/) },
  { kind: 'number-format', test: rt(/FormatException(?:: [^,]*, (.*))?$/), vars: g1('text') },
  { kind: 'invalid-cast', test: rt(/InvalidCastException/) },
  { kind: 'exception', test: rt(/^(?:[\w`]+\.)*([\w`]+)(?:: (.*))?$/s), vars: (m) => ({ name: m?.[1] ?? '', msg: (m?.[2] ?? '').split('\n')[0] }) },
];

export function friendly(e: RawError): FriendlyError {
  const real = e.name === 'Timeout' ? 'timeout' : e.name === 'Exception' ? `Unhandled exception. ${e.message}` : (e.message || e.name).replace(/^KBCHECK /, '');
  for (const r of RULES) {
    const res = r.test(e);
    if (res) {
      const mm = typeof res === 'object' ? res : null;
      const v = r.vars?.(mm, e) ?? {};
      const t = TEXT[r.kind] ?? ES_ERRORS[r.kind];
      return { kind: r.kind, title: fillT(t.title, v), hint: fillT(t.hint, v), real, line: e.line };
    }
  }
  const u = TEXT.unknown ?? ES_ERRORS.unknown;
  return { kind: 'unknown', title: u.title, hint: u.hint, real, line: e.line };
}

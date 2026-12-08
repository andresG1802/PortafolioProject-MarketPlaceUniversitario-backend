/**
 * Datos de demo del Marketplace Universitario.  Uso: `npm run db:seed`
 *
 * - Idempotente: si ya existen los usuarios de demo, no inserta nada.
 * - Genera imagenes SVG simples en uploads/ (la carpeta esta en .gitignore).
 * - Las resenas disparan el trigger `update_reputation`, asi que reputation_score queda calculado.
 */
import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';

const PASSWORD = 'Demo123456';

const pool = new Pool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_NAME ?? 'marketplace_db',
  user: process.env.DB_USER ?? 'marketplace_user',
  password: process.env.DB_PASSWORD ?? 'marketplace_pass',
});

const USERS = [
  { name: 'Valeria Cantu', email: 'valeria@uanl.edu.mx', university: 'UANL', bio: 'Ing. Mecatronica, 6to semestre. Vendo lo que ya no uso.' },
  { name: 'Diego Martinez', email: 'diego@unam.mx', university: 'UNAM', bio: 'Estudiante de Fisica. Entregas en CU.' },
  { name: 'Camila Rios', email: 'camila@tec.mx', university: 'Tec de Monterrey', bio: 'LAE. Respondo rapido por el chat.' },
  { name: 'Andres Pena', email: 'andres@uanl.edu.mx', university: 'UANL', bio: 'Sistemas computacionales.' },
  { name: 'Mariana Leal', email: 'mariana@udg.mx', university: 'UdeG', bio: 'Medicina, 2do ano.' },
  { name: 'Jose Villa', email: 'jose@ipn.mx', university: 'IPN', bio: 'ESIME. Laptops y accesorios revisados.' },
];

type Category = 'apuntes' | 'laptops' | 'accesorios';
type Condition = 'nuevo' | 'como_nuevo' | 'bueno' | 'aceptable';
type Status = 'disponible' | 'vendido' | 'pausado';

// [vendedor(idx), titulo, descripcion, precio, categoria, condicion, estado, materia, vistas]
const PRODUCTS: [number, string, string, number, Category, Condition, Status, string | null, number][] = [
  [0, 'Calculo de Stewart 8va edicion', 'Libro en buen estado, algunas paginas subrayadas con lapiz.', 450, 'apuntes', 'bueno', 'disponible', 'Calculo Diferencial', 120],
  [0, 'Calculadora Casio fx-991EX', 'Casi nueva, la use un semestre. Incluye tapa.', 380, 'accesorios', 'como_nuevo', 'disponible', 'Calculo Integral', 210],
  [0, 'Apuntes completos Estatica', 'Apuntes a mano escaneados + impresos, con ejercicios resueltos de clase.', 150, 'apuntes', 'bueno', 'vendido', 'Estatica', 95],
  [1, 'Laptop Lenovo ThinkPad T480', 'i5 8va gen, 16GB RAM, SSD 256GB. Bateria dura 4 horas.', 6500, 'laptops', 'bueno', 'disponible', null, 340],
  [1, 'Fisica Universitaria Sears-Zemansky Vol. 1', 'Edicion 14, sin rayones.', 520, 'apuntes', 'como_nuevo', 'disponible', 'Fisica I', 88],
  [1, 'Bata de laboratorio talla M', 'Usada dos semestres, limpia.', 120, 'accesorios', 'aceptable', 'pausado', 'Laboratorio de Quimica', 15],
  [2, 'MacBook Air M1 2020', '8GB / 256GB, color gris. Con cargador original y funda.', 11500, 'laptops', 'como_nuevo', 'disponible', null, 560],
  [2, 'Guia de examen Contabilidad Financiera', 'Resumen por temas y examenes anteriores.', 90, 'apuntes', 'nuevo', 'disponible', 'Contabilidad', 64],
  [2, 'Audifonos Sony WH-CH520', 'Bluetooth, poco uso.', 650, 'accesorios', 'como_nuevo', 'vendido', null, 130],
  [3, 'Laptop HP Pavilion 15 Ryzen 5', '8GB RAM, SSD 512GB. Teclado con una tecla floja.', 5200, 'laptops', 'aceptable', 'disponible', null, 190],
  [3, 'Arduino Uno + kit de sensores', 'Kit con protoboard, cables y 15 sensores.', 480, 'accesorios', 'bueno', 'disponible', 'Sistemas Embebidos', 77],
  [3, 'Estructuras de Datos en Java - Goodrich', 'Libro en ingles, 6ta edicion.', 400, 'apuntes', 'bueno', 'disponible', 'Estructuras de Datos', 54],
  [4, 'Atlas de Anatomia Netter', '7ma edicion, pasta dura, excelente estado.', 1400, 'apuntes', 'como_nuevo', 'disponible', 'Anatomia', 230],
  [4, 'Estetoscopio Littmann Classic III', 'Original, con estuche. Se vende por cambio de modelo.', 2300, 'accesorios', 'bueno', 'disponible', 'Propedeutica', 310],
  [4, 'Apuntes de Bioquimica', 'Mapas conceptuales a color, todo el semestre.', 180, 'apuntes', 'nuevo', 'disponible', 'Bioquimica', 99],
  [5, 'Laptop Dell Latitude 5490', 'i7, 16GB RAM, SSD 512GB. Revisada y con Windows 11.', 7200, 'laptops', 'bueno', 'disponible', null, 275],
  [5, 'Multimetro digital Steren', 'Con puntas nuevas.', 260, 'accesorios', 'bueno', 'disponible', 'Circuitos Electricos', 43],
  [5, 'Mouse Logitech MX Master 3', 'Usado, funciona perfecto.', 900, 'accesorios', 'bueno', 'pausado', null, 61],
];

// [comprador, producto(idx), rating, comentario]  -> el vendedor es el dueno del producto
const REVIEWS: [number, number, number, string | null][] = [
  [3, 2, 5, 'Los apuntes estan super completos, me salvaron el parcial. Entrega puntual en la facultad.'],
  [1, 8, 4, 'Audifonos en buen estado, tal como en las fotos. Tardo un poco en contestar.'],
  [5, 0, 5, 'Muy amable y el libro esta como lo describio.'],
  [2, 3, 3, 'La laptop funciona, pero la bateria dura menos de lo que dijo.'],
  [0, 12, 5, null],
  [3, 13, 5, 'Estetoscopio original, llego con estuche. Recomendada.'],
  [1, 15, 4, 'Buena laptop, bien revisada. El cargador no era el original.'],
];

// [comprador, producto(idx), mensajes [deQuien: 'b'|'s', texto]]
const CONVERSATIONS: [number, number, ['b' | 's', string][]][] = [
  [1, 1, [
    ['b', 'Hola! Sigue disponible la calculadora?'],
    ['s', 'Si, sigue disponible. Te la puedo entregar en la facultad de ingenieria.'],
    ['b', 'Perfecto, me la dejas en 350?'],
    ['s', 'Va, en 350. Nos vemos manana a las 12 en la explanada.'],
  ]],
  [3, 6, [
    ['b', 'Hola, la MacBook tiene algun detalle en la pantalla?'],
    ['s', 'Ninguno, esta impecable. Te puedo mandar mas fotos.'],
  ]],
  [5, 4, [
    ['b', 'Me interesa el libro de fisica, aceptas transferencia?'],
    ['s', 'Claro, pero mejor pagame al entregar en CU para que lo revises.'],
  ]],
  // Ejemplo sospechoso para probar la moderacion del AI Gateway
  [2, 15, [
    ['b', 'Hola, me interesa la laptop Dell.'],
    ['s', 'Te la dejo en 5000 pero depositame antes a esta cuenta y te la mando por paqueteria, no la apartes por la app.'],
  ]],
];

const COLORS: Record<Category, string> = { apuntes: '#2563eb', laptops: '#7c3aed', accesorios: '#059669' };

function placeholderSvg(title: string, category: Category): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const words = title.split(' ');
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && (last + ' ' + w).length <= 22) lines[lines.length - 1] = last + ' ' + w;
    else lines.push(w);
  }
  const text = lines
    .slice(0, 4)
    .map((l, i) => `<text x="200" y="${150 + i * 34}" font-size="26" text-anchor="middle" fill="#fff" font-family="sans-serif">${esc(l)}</text>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect width="400" height="400" fill="${COLORS[category]}"/><text x="200" y="80" font-size="18" text-anchor="middle" fill="#ffffffaa" font-family="sans-serif">${category.toUpperCase()}</text>${text}</svg>`;
}

async function main() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query('SELECT 1 FROM users WHERE email = $1', [USERS[0].email]);
    if (rows.length) {
      console.log('Los usuarios de demo ya existen; no se insertan datos otra vez.');
      return;
    }

    const uploadsDir = path.join(process.cwd(), process.env.UPLOADS_DIR ?? 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });

    await client.query('BEGIN');
    const hash = await bcrypt.hash(PASSWORD, 10);
    const userIds: number[] = [];
    for (const u of USERS) {
      const r = await client.query(
        'INSERT INTO users (name, email, password, university, bio) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [u.name, u.email, hash, u.university, u.bio],
      );
      userIds.push(r.rows[0].id);
    }

    const productIds: number[] = [];
    for (const [i, [seller, title, description, price, category, condition, status, subject, views]] of PRODUCTS.entries()) {
      const file = `seed-product-${i + 1}.svg`;
      fs.writeFileSync(path.join(uploadsDir, file), placeholderSvg(title, category));
      const r = await client.query(
        `INSERT INTO products (seller_id, title, description, price, category, condition, status, images, subject, university, views, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, NOW() - ($12 || ' days')::interval) RETURNING id`,
        [userIds[seller], title, description, price, category, condition, status, [`/uploads/${file}`], subject,
          USERS[seller].university, views, String(PRODUCTS.length - i)],
      );
      productIds.push(r.rows[0].id);
    }

    for (const [buyer, p, rating, comment] of REVIEWS) {
      await client.query(
        'INSERT INTO reviews (reviewer_id, reviewed_id, product_id, rating, comment) VALUES ($1,$2,$3,$4,$5)',
        [userIds[buyer], userIds[PRODUCTS[p][0]], productIds[p], rating, comment],
      );
    }

    const favorites: [number, number][] = [[1, 6], [1, 12], [3, 6], [3, 15], [5, 1], [0, 3], [2, 13], [4, 10]];
    for (const [u, p] of favorites) {
      await client.query('INSERT INTO favorites (user_id, product_id) VALUES ($1,$2)', [userIds[u], productIds[p]]);
    }

    for (const [buyer, p, msgs] of CONVERSATIONS) {
      const seller = PRODUCTS[p][0];
      const conv = await client.query(
        'INSERT INTO conversations (product_id, buyer_id, seller_id) VALUES ($1,$2,$3) RETURNING id',
        [productIds[p], userIds[buyer], userIds[seller]],
      );
      const convId = conv.rows[0].id;
      for (const [k, [from, content]] of msgs.entries()) {
        const minutesAgo = (msgs.length - k) * 7;
        await client.query(
          `INSERT INTO messages (conversation_id, sender_id, content, read, created_at)
           VALUES ($1,$2,$3,$4, NOW() - ($5 || ' minutes')::interval)`,
          [convId, userIds[from === 'b' ? buyer : seller], content, k < msgs.length - 1, String(minutesAgo)],
        );
      }
      const [, lastText] = msgs[msgs.length - 1];
      await client.query(
        "UPDATE conversations SET last_message = $1, last_message_at = NOW() - interval '7 minutes' WHERE id = $2",
        [lastText, convId],
      );
    }

    await client.query('COMMIT');
    console.log(
      `Demo creada (password ${PASSWORD}): ${USERS.length} usuarios, ${PRODUCTS.length} productos, ` +
        `${REVIEWS.length} resenas, ${favorites.length} favoritos, ${CONVERSATIONS.length} conversaciones.`,
    );
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

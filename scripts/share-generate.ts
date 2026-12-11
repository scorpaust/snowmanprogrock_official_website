// Gera os textos de partilha das notícias que ainda não os têm.
// Uso: npm run share:generate (base de teste) ou npm run prod:share:generate (site verdadeiro).
import { pool } from "../server/db";
import { generateMissingShareCopy } from "../server/share-generate";

if (!process.env.ANTHROPIC_API_KEY) console.warn("Sem ANTHROPIC_API_KEY: vão ser usados os textos de recurso.");
generateMissingShareCopy(console.log)
  .then((s) => console.log(`\n${s.news} notícias: ${s.generated} idiomas gerados, ${s.fallback} com texto de recurso, ${s.kept} já tinham textos.`))
  .catch((error) => {
    console.error(`Cancelado: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

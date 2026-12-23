import path from 'node:path';
import { generateRepository } from './generate.ts';
const [config, output, ...extra] = process.argv.slice(2);
if (!config || !output || extra.length) {
  console.error('Usage: npm run generate -- <repository.yaml> <output-directory>');
  process.exitCode = 1;
} else {
  try {
    const result = generateRepository({config: path.resolve(config), output: path.resolve(output)});
    console.log(`Generated ${Object.values(result.index.entries).flat().length} artifact versions in ${result.output}`);
  } catch (error) {
    console.error((error as Error).message); process.exitCode = 1;
  }
}

/// <reference lib="webworker" />
/** Abre, confere e desenha um .docx fora da página. */

import { atenderNoWorker } from '../atenderNoWorker';
import { desenharWord } from './desenharWord';
import { prepararWord } from './prepararWord';

atenderNoWorker(async (bytes: Uint8Array) => desenharWord(await prepararWord(bytes)));

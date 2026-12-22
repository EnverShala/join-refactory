// @ts-check
import { bootPage } from '../app/boot-page.js';

bootPage({ guard: 'protected' }).catch((err) => console.error(err));

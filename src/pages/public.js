// @ts-check
import { bootPage } from '../app/boot-page.js';

bootPage({ guard: 'public' }).catch((err) => console.error(err));

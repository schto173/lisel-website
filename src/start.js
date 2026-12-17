import { createApp } from './server.js';
import { config } from './config.js';

const { app } = await createApp();
app.listen(config.port, () => console.log(`LISEL site on http://localhost:${config.port}`));

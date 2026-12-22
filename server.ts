/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Local dev / Node entry point. The implementation lives in the Vercel API
// function so production uses the same server code.
import app, { startServer } from "./api/index";

export { app, startServer };
export default app;

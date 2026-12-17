/**
 * Register OD Braille with OpenDraft: the plugin's entry module, for
 * OPENDRAFT_PLUGINS (desktop, mobile and web builds) and the runtime folder.
 */
import { pluginRegistry } from '@core/plugins/registry';
import { registerTranslations } from './i18n';
import { braillePlugin } from './plugin';

try {
  registerTranslations();
  pluginRegistry.register(braillePlugin);
} catch (err) {
  // A plugin that fails to register must not stop the app from starting.
  console.error('[od-braille] could not register; OpenDraft will start without it', err);
}

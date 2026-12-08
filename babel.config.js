/**
 * Expo's default preset, plus one small plugin: inside src/, `Text` and `TextInput` imported from
 * 'react-native' become AppText / AppTextInput (src/components/AppText.tsx) so the whole app uses
 * the brand font without changing every screen.
 */
const path = require('path');

const APP_TEXT = path.resolve(__dirname, 'src/components/AppText.tsx');
const SRC = path.resolve(__dirname, 'src') + path.sep;

function appTextPlugin({ types: t }) {
  return {
    name: 'app-text',
    visitor: {
      ImportDeclaration(p, state) {
        const file = state.filename || '';
        if (p.node.source.value !== 'react-native' || !file.startsWith(SRC) || file === APP_TEXT) return;
        const SWAP = { Text: 'AppText', TextInput: 'AppTextInput' };
        const keep = [];
        const swapped = [];
        for (const s of p.node.specifiers) {
          const name = t.isImportSpecifier(s) ? (s.imported.name ?? s.imported.value) : null;
          if (name && SWAP[name] && s.importKind !== 'type') swapped.push(t.importSpecifier(t.identifier(s.local.name), t.identifier(SWAP[name])));
          else keep.push(s);
        }
        if (!swapped.length) return;
        p.insertAfter(t.importDeclaration(swapped, t.stringLiteral('@/components/AppText')));
        if (keep.length) p.node.specifiers = keep;
        else p.remove();
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [appTextPlugin],
  };
};

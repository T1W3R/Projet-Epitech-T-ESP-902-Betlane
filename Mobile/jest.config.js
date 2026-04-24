module.exports = {
  preset: "jest-expo",
  // Les fichiers de test sont dans tests/mobile/ à la racine du dépôt
  roots: ["<rootDir>/../tests/mobile"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
  // Permet de résoudre react-native, zod, etc. depuis Mobile/node_modules
  // même si le fichier de test est dans tests/mobile/
  modulePaths: ["<rootDir>/node_modules"],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@testing-library)",
  ],
};

export default {
  root: 'src',
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: { input: { index: 'src/index.html', frame: 'src/frame.html' } },
  },
}

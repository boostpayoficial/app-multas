/**
 * Comprime fotos e comprovantes no navegador via Canvas antes de salvar e embutir no PDF.
 * Redimensiona mantendo proporção (máx 1280px) e converte para JPEG otimizado.
 */
export async function compressImageFile(file, options = {}) {
  const maxDimension = options.maxDimension || 1280;
  const quality = options.quality || 0.72;

  const originalSize = file.size || 0;

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
    image.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  // Fundo branco evita transparência preta ao converter PNG para JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64Length = compressedDataUrl.split(',')[1]?.length || 0;
  const compressedSize = Math.round((base64Length * 3) / 4);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name || 'comprovante.jpg',
    caption: file.name?.replace(/\.[^.]+$/, '') || 'Evidência anexa',
    mimeType: 'image/jpeg',
    dataUrl: compressedDataUrl,
    width,
    height,
    originalSize,
    compressedSize,
  };
}

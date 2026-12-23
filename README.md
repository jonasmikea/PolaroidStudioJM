# PolaroidStudioJM

Programa desktop instalável para Windows para enquadrar fotos nos formatos **Polaroid (9×10 cm / foto 8×8 cm)** e **Foto 3×4 cm**, montar folhas A4 automaticamente com medidas físicas exatas e exportar em **PDF 300 DPI** ou imprimir direto — com **detecção e instalação automática de atualizações**.

## Download Oficial

- **Página oficial:** https://jonasmikea.github.io/PolaroidStudioJM/
- **Instalador Windows:** https://github.com/jonasmikea/PolaroidStudioJM/releases/latest/download/PolaroidStudioJM-Setup.exe
- **Versão Portátil (.exe):** https://github.com/jonasmikea/PolaroidStudioJM/releases/latest/download/PolaroidStudioJM.exe

## Recursos

- **Polaroid (9×10 cm):** foto 8×8 cm, margens 0,5 / 0,5 / 1,5 cm, 4 ou 6 cartões por folha A4, cores de moldura e legendas manuscritas.
- **Foto 3×4 cm:** sem borda, 30 ou 36 fotos por folha A4, multiplicador rápido de cópias.
- **Exportação nativa em PDF A4 (300 DPI):** sem margens, pronto para imprimir em Escala 100%.
- **Atualização automática:** consulta `update.json` na última GitHub Release (com fallback para a API de releases) e valida a integridade **SHA-256** antes de executar o instalador.

## Desenvolvimento local

```powershell
npm install
npm test
npm start
```

## Gerar executáveis (Instalador + Portátil)

```powershell
npm run build:win
```

Os arquivos são gerados em `dist/PolaroidStudioJM-Setup.exe` e `dist/PolaroidStudioJM.exe`.

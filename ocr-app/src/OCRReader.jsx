import React, { useState } from "react";
import Tesseract from "tesseract.js";
import "./../src/styles.css"; // ✅ Importa tu hoja de estilos

export default function OCRReader() {
  const [images, setImages] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleUpload = (e) => {
    const files = Array.from(e.target.files);
    const imgUrls = files.map((f) => URL.createObjectURL(f));
    setImages(imgUrls);
    setResults([]);
  };

  const preprocessImage = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
          const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
          const bw = avg > 128 ? 255 : 0;
          data[i] = data[i + 1] = data[i + 2] = bw;
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      };
    });


const verifyWithAI = async (ocrText) => {
  
};



  const runOCR = async () => {
    setLoading(true);

    const ocrResults = await Promise.all(
      images.map(async (img) => {
        const processed = await preprocessImage(img);
        const {
          data: { text },
        } = await Tesseract.recognize(processed, "eng", {
          logger: (m) => console.log(m),
        });

        // 1. Detectar números con decimales opcionales
        const numbers =
          text.match(/\d+(?:[.,]\d+)?/g)?.map((n) =>
            parseFloat(n.replace(",", "."))
          ) || [];

        let sumCheck = null;
        let detectedTotal = null;

        if (numbers.length > 0) {
          const totalRegex = /TOTAL[^0-9]*(\d+(?:[.,]\d+)?)/i;
          const totalMatch = text.match(totalRegex);

          if (totalMatch) {
            detectedTotal = parseFloat(totalMatch[1].replace(",", "."));
          } else {
            detectedTotal = Math.max(...numbers);
          }

          const subtotales = numbers.filter((n) => n !== detectedTotal);
          const suma = subtotales.reduce((a, b) => a + b, 0);

          sumCheck = Math.abs(suma - detectedTotal) < 0.5;
        }

        // 🔥 Aquí llamamos a la IA para verificar de forma más confiable
        const aiCheck = await verifyWithAI(text);

        return { img, text, numbers, sumCheck, aiCheck };
      })
    );

    setResults(ocrResults);
    setLoading(false);
  };

  return (
    <div className="ocr-container">
      <h1 className="ocr-title">OCR con Tesseract.js + IA</h1>

      <div className="flex flex-col items-center">
        <input
          type="file"
          multiple
          onChange={handleUpload}
          className="ocr-input"
        />
        <button
          onClick={runOCR}
          disabled={loading || images.length === 0}
          className="ocr-btn"
        >
          {loading ? "Procesando..." : "Procesar Imágenes"}
        </button>
      </div>

      {images.length > 0 && (
        <div className="ocr-grid">
          {images.map((src, i) => (
            <div key={i} className="ocr-image-card">
              <img src={src} alt={`upload-${i}`} />
              <p>Imagen {i + 1}</p>
            </div>
          ))}
        </div>
      )}

      <div className="ocr-result">
        {results.map((res, i) => (
          <div key={i} className="ocr-result-card">
            <h2>Resultado Imagen {i + 1}</h2>
            <p>
              <strong className="text-detectado">Texto detectado:</strong>{" "}
              {res.text || "No se detectó texto"}
            </p>
            <p>
              <strong className="text-numeros">Números:</strong>{" "}
              {res.numbers.length > 0 ? res.numbers.join(", ") : "Ninguno"}
            </p>
            {res.sumCheck !== null && (
              <p>
                <strong className="text-suma">¿La suma es correcta (lógica)?</strong>{" "}
                {res.sumCheck ? "❌ No" : "✅ Sí"}
              </p>
            )}
            <p>
              <strong className="text-ia">Verificación IA:</strong>{" "}
              {res.aiCheck}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

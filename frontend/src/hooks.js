import { useEffect, useRef, useState } from "react";

// Executa `fn` já na montagem e depois a cada `ms`. Se `chave` mudar, recomeça.
export function useAtualizacao(fn, ms, chave) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let vivo = true;
    const rodar = () => vivo && ref.current();
    rodar();
    const id = setInterval(rodar, ms);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, [ms, chave]);
}

// Relógio que avança a cada `ms`, para os textos "há 30 s" se atualizarem sozinhos
export function useAgora(ms = 5000) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return agora;
}

# PRD — Site institucional Hana Decor

> Produto: home institucional de `hanadecor.com.br` (revestimentos naturais importados: seixos telados, cubas de pedra, pedras Hijau & Hitam).
> Dono do projeto: Matheus Cortes. Criado em 2026-09-11.

## 1. Problema

O site atual é um WordPress + Elementor (tema Hello Elementor, Elementor Pro, ElementsKit, Essential Addons, MetForm, Qi Addons, Yoast, Site Kit). A cliente acha o site **"muito genérico e muito sem sal"**. O diagnóstico confirma:

- esqueleto de template: foto com título centralizado → texto → 3 cards iguais → números → contato;
- a cor da marca (âmbar do frangipani do logo, `#F8B810`) não aparece em lugar nenhum;
- o formulário de contato mostra o placeholder quebrado "No content is added yet.";
- dois `<h1>` na página ("SEIXOS TELADOS" e "contato"), títulos de seção em `<h6>`;
- página pesada (dezenas de CSS/JS de plugins, fotos PNG de 1–2 MB).

## 2. Para quem

| Persona | O que precisa |
|---|---|
| Arquiteto / designer de interiores | ver textura e aplicação real do material, pedir orçamento rápido |
| Cliente final de alto padrão | se encantar com o material, entender as linhas, falar com a equipe |
| Equipe comercial da Hana Decor | receber o lead no CRM e na planilha, com origem e UTMs |

Fonte da persona: o próprio texto do site ("atendimento personalizado para arquitetos, designers e clientes que valorizam qualidade e sofisticação").

## 3. Objetivos e métricas de sucesso

| Objetivo | Métrica |
|---|---|
| Identidade própria, fora do template | direção "Mostruário" aprovada pelo Matheus; nenhum grid de cards iguais |
| Manter a conversão | 100% dos caminhos de orçamento do site antigo continuam existindo (simulador + links diretos de WhatsApp) |
| Manter o funil de dados | lead do simulador chega ao CRM, à planilha e ao `dataLayer` com os mesmos campos de antes |
| Zero WordPress | nenhum arquivo, caminho ou marca de WP/Elementor/Yoast no site novo |
| Leve | cada foto ≤ 400 KB; página sem dependências além de Google Fonts e GTM |

## 4. Fora de escopo

- As outras páginas do WordPress: `/bio/`, `/seixos/`, `/seixos_google/`, `/seixos-premium/`, `/sobre/` (landing pages de anúncio e link da bio).
- E-commerce, preços, catálogo técnico (ficha técnica, SketchUp, DXF), calculadora de m².
- Blog, CMS ou painel para a cliente editar.
- Deploy, troca de DNS e hospedagem.

## 5. Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-01 | Todos os textos do site atual aparecem no site novo; acréscimos seguem o mesmo tom de escrita |
| RF-02 | Hero com foto de fundo e texto centralizado: "sofisticação atemporal / Seixos Telados", texto e botão "Simule seu orçamento" |
| RF-03 | Mostruário de seixos com as 12 placas reais da Hana Decor, só com o nome de cada seixo |
| RF-04 | Linhas de produto (Seixos importados, Cubas, Hijau & Hitam), sem numeração, cada uma com fotos e botão de cotação |
| RF-05 | Simulador de orçamento: nome + WhatsApp → abre o WhatsApp com mensagem pronta, envia o lead ao CRM e à planilha, registra `lead_whatsapp` no `dataLayer` e guarda os parâmetros de campanha em cookie |
| RF-06 | Contato: telefone, e-mail, depósitos (Cotia – SP, Trancoso – BA), redes sociais e formulário do simulador na própria seção |
| RF-07 | Botão fixo "Orçamento no WhatsApp" em todas as telas |
| RF-08 | Galeria extensível: adicionar foto = copiar uma linha de HTML, sem mexer em JS |
| RF-09 | SEO técnico: título, descrição, Open Graph, JSON-LD, sitemap, robots, favicon |
| RF-10 | Google Tag Manager `GTM-5VWKG7C4` mantido |
| RF-11 | Foto ampliada ao clicar na galeria (lightbox) |

## 6. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | Sem WordPress: nenhum `wp-content`, `wp-includes`, `wp-json`, `elementor`, `yoast`, `xmlrpc` no site novo |
| RNF-02 | Trilha B da casa: HTML + CSS + JS puros, sem build e sem `package.json` no site |
| RNF-03 | Desempenho: fotos em WebP com `width`/`height`, `loading="lazy"` abaixo da dobra, cada arquivo ≤ 400 KB |
| RNF-04 | Acessibilidade: skip-link, foco visível, `aria-*` em pt-BR, um único `h1`, `prefers-reduced-motion` respeitado, contraste AA no texto |
| RNF-05 | Responsivo sem rolagem horizontal de 360 a 1920 px |
| RNF-06 | Privacidade/LGPD: o simulador coleta nome e telefone e grava cookies de campanha por 90 dias — precisa de aviso/política (ver perguntas abertas) |
| RNF-07 | Segurança: o token do CRM **não é gravado no repositório** (guardrail G2). Hoje ele está exposto no HTML público do WordPress |

## 7. Restrições

- Textos mantidos (pedido do Matheus, 2026-09-11).
- Fotos: só as mais bonitas; o Matheus adiciona mais depois.
- Fontes do site antigo: Marcellus e DM Sans.
- Paleta clara do site antigo (`#F4F1EB`, `#AF9888`, `#262626`, `#DFDEDC`); o amarelo fica só no logo.
- No máximo 4 seções, texto mínimo, foco em conversão.

## 8. Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Trocar o domínio derruba `/bio/` e as landing pages de anúncio | link da bio do Instagram e campanhas quebram | não publicar a home nova no domínio antes de decidir o destino dessas páginas |
| Token do CRM vazio no site novo | leads param de chegar ao CRM (WhatsApp e planilha seguem) | campo `crmToken` marcado ⚠️ no topo do `main.js` + item nº 1 do checklist de publicação |
| Fotos originais pequenas (700×1000) | foto do hero levemente macia em telas 2× | pedir originais em alta à cliente |
| Número "90k Projetos realizados" parece alto | credibilidade | mantido por regra de texto; confirmar com a cliente |

## 9. Perguntas abertas

1. **Token do CRM**: colar no `main.js` (fica público, igual hoje) ou criar uma função na Vercel que guarda o token em variável de ambiente?
2. **Deploy**: onde publicar e o que fazer com `/bio/`, `/seixos/`, `/seixos_google/`, `/seixos-premium/`, `/sobre/`?
3. "90k Projetos realizados" — é projetos ou m²?
4. Instagram oficial: `@hanadecorrevestimentos` (enviado pelo Matheus) ou `@hanadecorbali` (link do site antigo e da caixa)?
5. Nomes comerciais das cores/texturas do mostruário.
6. Havia uma segunda cópia do simulador com o número `5511972280407`, que nunca rodava (erro de script). Esse número tem uso?
7. A caixa de envio traz "Rua Carlos Alberto Parracho, 398, Trancoso, (73) 98212-3518". É o endereço do depósito de Trancoso e pode ir para o site?
8. Política de privacidade / aviso de cookies: a cliente tem texto?

## 10. Histórico de decisões

| Data | Decisão | Palavras do Matheus |
|---|---|---|
| 2026-09-11 | Remodelar a home | "a cliente esta achando ele muito generico e muito sem sal eu queria dar uma remodelada nele" |
| 2026-09-11 | Referências do nicho no mundo todo, sem site genérico | "busque como referencias sites de todo o mundo nesse mesmo cenario (arquitetura), não quero que seja um site generico e feio" |
| 2026-09-11 | Stack livre; framework opcional | "a linguagem pode manter html css e js se quiser pode usar um framewoork tipo bootstrap ou tailwind" → escolhido HTML/CSS/JS puros (Trilha B) |
| 2026-09-11 | Sem WordPress | "quero que remova qualquer traço do wordpress dele" |
| 2026-09-11 | Textos mantidos | "os textos devem ser mantidos porem caso queira adicionar algo matenha a forma de escrita" |
| 2026-09-11 | Fotos curadas | "as imagens não precisa utilizar todas somente as mais bonitas e depois eu posso colocar mais imagens" |
| 2026-09-11 | Direção visual | escolheu **"Mostruário"** entre Mostruário / Galeria flutuante / Pedra vulcânica |
| 2026-09-11 | Fotos Adobe Stock | respondeu **"Usar"** (a cliente tem a licença) |
| 2026-09-11 | Organização | "quero que organize a pasta tambem e deixe somente o necessario" → `site/`, `docs/`, `tests/`; espelho do WordPress apagado |
| 2026-09-11 | Estrutura de deploy | "o site so deve ter um index html no root" → conteúdo de `site/` movido para a raiz do repositório; `docs/` e `tests/` fora do deploy pelo `.vercelignore` |
| 2026-09-18 | Hospedagem | "quero tirar esse site da vercel e colocar na vps" → VPS Hostinger atrás do `edge-caddy`, servidor Node sem dependência (spec 002). Virada do DNS e remoção do projeto da Vercel ficam com o Matheus |
| 2026-09-11 | Fotos do Drive | "as fotos extras pegue do drive essas não gostei" · caminho `G:\Meu Drive\PASTA - CRIA\CRIAÇÃO\HANA DECOR\01 - ENTREGAS\MIDIAS` |
| 2026-09-11 | Estrutura | "esta com uma estrutura muito generica esses numeros assim muito genericos" · "não quero que divida as seções por numeros/topicos" |
| 2026-09-11 | Fontes | "as fontes mantenha do site antigo" → Marcellus + DM Sans (substitui o Archivo e contraria o brandbook, que pede Wantsignature/Acumin) |
| 2026-09-11 | Hero | "eu quero o hero com foto de fundo e texto centralizado na seção" |
| 2026-09-11 | Cores | "antes passava um tom bem mais clean e limpo esse esta forte" → paleta do site antigo, sem o amarelo do brandbook |
| 2026-09-11 | Rodapé e WhatsApp | "esse footer esta ridicularmente feio" · "o botão de whatsapp deve ser somente na lateral com o logo" |
| 2026-09-11 | Sombra e botões | "esse sombreamento foge da estetica do site e esse amarelo usado nos botões estão ridiculos" |
| 2026-09-11 | Tamanho | "eu não quero que tenha muito texto deve ser algo rapido apenas para conversão então 4 seções é mais q o suficiente" → 4 seções, só texto do site antigo |

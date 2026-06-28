// Minimal branded 500 error page used by the server entry when SSR fails.
export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>服务暂时不可用</title>
    <style>
      :root { color-scheme: light dark; }
      html, body { height: 100%; margin: 0; }
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        background: #0f172a;
        color: #f8fafc;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }
      .card {
        max-width: 480px;
        text-align: center;
      }
      h1 { font-size: 1.5rem; margin: 0 0 12px; }
      p { margin: 0 0 16px; color: #cbd5e1; line-height: 1.5; }
      a {
        display: inline-block;
        padding: 10px 18px;
        border-radius: 8px;
        background: #6366f1;
        color: #fff;
        text-decoration: none;
        font-weight: 500;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>服务暂时不可用</h1>
      <p>页面加载时发生错误，请稍后重试。</p>
      <a href="/">返回首页</a>
    </div>
  </body>
</html>`;
}

import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const fallbackToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImVlOTA0NmVhZDJlMDUwMDAxMGVkNTA0M2I0ODNkODRiMGM1MmM3YzQiLCJ0eXAiOiJKV1QifQ.eyJuYW1lIjoiRGlvZ28gQmFzdG9zIiwidXNlcklkIjoyMjIwMCwiaGFuZGxlIjoiZGlvZ29iYXN0b3MiLCJkaXNwbGF5TmFtZSI6IkRpb2dvIEJhc3RvcyIsInJvbGUiOiJVU0VSIiwib25ib2FyZGluZ0NvbXBsZXRlZCI6dHJ1ZSwiYXZhdGFyVXBkYXRlZEF0IjoxNzgwMzUwMjk3MjE3LCJpc3MiOiJodHRwczovL3NlY3VyZXRva2VuLmdvb2dsZS5jb20vZGFjb3BhLTk3YTE0IiwiYXVkIjoiZGFjb3BhLTk3YTE0IiwiYXV0aF90aW1lIjoxNzgxNjM4MDE1LCJ1c2VyX2lkIjoiTFBFdjVhNnM4UWVLMlhlSFgwRUhWNEFyV1EyMiIsInN1YiI6IkxQRXY1YTZzOFFlSzJYZUhYMEVIVjRBcldRMjIiLCJpYXQiOjE3ODE2NTg3NjgsImV4cCI6MTc4MTY2MjM2OCwiZW1haWwiOiJkaW9nb3Z2YkBnbWFpbC5jb20iLCJlbWFpbF92ZXJpZmllZCI6dHJ1ZSwiZmlyZWJhc2UiOnsiaWRlbnRpdGllcyI6eyJhcHBsZS5jb20iOlsiMDAwOTQwLjNmODJhOWI0MjFjNzQxN2NhZjdiMWJmNTI4YWE5YTI4LjE4MDQiXSwiZ29vZ2xlLmNvbSI6WyIxMDY2MDQzOTA3MDI0MTM3MTYyMDAiXSwiZW1haWwiOlsiZGlvZ292dmJAZ21haWwuY29tIl19LCJzaWduX2luX3Byb3ZpZGVyIjoiZ29vZ2xlLmNvbSJ9fQ.NN9T13_ROoGn6ZLr6qRNXWQremoi1LXI6r7uk8eFusu98SDqOIeftGmeMwyXvPyFvt3Bh3qE90Q0_F4OTShmJsWaPSUDOFkAvloPnTE3jMuN_S_sQ1sg7KZb8Pj14zICrbvGE54KLxtde60QV7UOkWSfhxUaTMtzwlY4aUG24kkUO8dakr3ZarAxphEWICfs2_sGtnKeF5BgTgnEAhE-6m7HDqgOGIyzEZBmaXUkuMRIlA4LxVtft1-wAbE9S-JtO85ObCPgpbJnl8r4cLuYpXV5eoKNZGvH5BFmvuYzlZNHfHN666IMUHuNFemooVtB8mpq8JMN0fDyy627JRmR7w';

function getToken(req: express.Request, envToken: string | undefined): string {
  let auth = req.headers.authorization;
  if (!auth || auth === 'null' || auth === 'undefined') auth = envToken;
  if (!auth || auth === 'null' || auth === 'undefined' || auth.includes('…')) auth = fallbackToken;
  
  const clean = auth.replace(/[^\x20-\x7E]/g, '');
  return clean.startsWith('Bearer ') ? clean : `Bearer ${clean}`;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Proxy route for leaderboard
  app.get('/api/leaderboard', async (req, res) => {
    try {
      const authHeader = getToken(req, process.env.DACOPA_API_TOKEN);

      const response = await fetch('https://api.dacopa.com/groups/J3C9X9J6/leaderboard', {
        headers: {
          'Accept': 'application/json',
          'Authorization': authHeader,
          'Origin': 'https://app.dacopa.com',
          'X-Client-Capabilities': 'predictions-v2',
        }
      });
      if (!response.ok) {
        const text = await response.text();
        if (response.status !== 401 && response.status !== 403) {
          console.error('API Error Leaderboard:', response.status, text);
        }
        return res.status(response.status).json({ error: `API returned ${response.status}`, message: text, authError: response.status === 401 || response.status === 403 });
      }
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      res.status(500).json({ error: 'Failed to fetch leaderboard' });
    }
  });

  app.get('/api/live', async (req, res) => {
    try {
      const authHeader = getToken(req, process.env.DACOPA_API_TOKEN);
      console.log('API /live Auth Header:', authHeader.substring(0, 30));

      const response = await fetch('https://api.dacopa.com/groups/J3C9X9J6/leaderboard/live', {
        headers: {
          'Accept': 'application/json',
          'Authorization': authHeader,
          'Origin': 'https://app.dacopa.com',
          'X-Client-Capabilities': 'predictions-v2',
        }
      });

      if (!response.ok) {
        const errText = await response.text();
        if (response.status !== 401 && response.status !== 403) {
          console.error('API Error Response:', response.status, errText);
        }
        if (response.status === 401 || response.status === 403) {
          return res.json({ liveMatches: [], authError: true });
        }
        return res.json({ liveMatches: [], authError: true });
      }

      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error('Error fetching live leaderboard:', error);
      res.json({ liveMatches: [] });
    }
  });

  app.get('/api/dashboard', async (req, res) => {
    try {
      const authHeader = getToken(req, process.env.DACOPA_API_TOKEN);
      const response = await fetch('https://api.dacopa.com/dashboard', {
        headers: {
          'Accept': 'application/json',
          'Authorization': authHeader,
          'Origin': 'https://app.dacopa.com',
          'X-Client-Capabilities': 'predictions-v2',
        }
      });
      if (!response.ok) {
        const text = await response.text();
        if (response.status !== 401 && response.status !== 403) {
          console.error('API Error Response:', response.status, text);
        }
        return res.status(response.status).json({ error: `API returned ${response.status}`, message: text, authError: response.status === 401 || response.status === 403 });
      }
      const data = await response.json();
      res.json(data);
    } catch (error) {
      console.error('Error fetching dashboard:', error);
      res.status(500).json({ error: 'Failed to fetch dashboard' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();

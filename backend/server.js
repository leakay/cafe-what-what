const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(bodyParser.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const DATA_FILE = path.join(__dirname, 'data.json');

function loadData(){
  try{
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  }catch(e){
    return { products: [], transactions: [] };
  }
}

function saveData(data){
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

let data = loadData();
if(!data.products) data.products = [];
if(!data.transactions) data.transactions = [];

// multer for image uploads
const uploadDir = path.join(__dirname, 'uploads');
if(!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const name = Date.now() + '-' + file.originalname.replace(/\s+/g,'_');
    cb(null, name);
  }
});
const upload = multer({ storage });

// API: GET /api/products
app.get('/api/products', (req, res) => {
  data = loadData();
  res.json(data.products);
});

// POST /api/products
app.post('/api/products', (req, res) => {
  const p = req.body;
  const id = data.products.length ? Math.max(...data.products.map(x=>x.id))+1 : 1;
  const product = { id, ...p };
  data.products.push(product);
  saveData(data);
  res.json(product);
});

// PUT /api/products/:id
app.put('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  const idx = data.products.findIndex(x=>x.id===id);
  if(idx===-1) return res.status(404).json({error:'Not found'});
  data.products[idx] = { ...data.products[idx], ...req.body };
  saveData(data);
  res.json(data.products[idx]);
});

// DELETE /api/products/:id
app.delete('/api/products/:id', (req, res) => {
  const id = Number(req.params.id);
  data.products = data.products.filter(x=>x.id!==id);
  saveData(data);
  res.json({ ok:true });
});

// GET transactions
app.get('/api/transactions', (req, res) => {
  data = loadData();
  res.json(data.transactions);
});

// POST transactions (for stock changes and sales)
app.post('/api/transactions', (req, res) => {
  const t = req.body;
  const id = data.transactions.length ? Math.max(...data.transactions.map(x=>x.id))+1 : 1;
  const tx = { id, createdAt: new Date().toISOString(), ...t };
  data.transactions.push(tx);
  // apply change to product stock if productId provided
  if(tx.productId){
    const p = data.products.find(x=>x.id === tx.productId);
    if(p){
      p.quantity = Number(p.quantity || 0) + Number(tx.change || 0);
    }
  }
  saveData(data);
  res.json(tx);
});

// upload endpoint
app.post('/api/upload', upload.single('file'), (req, res) => {
  if(!req.file) return res.status(400).json({ error: 'No file' });
  const url = '/uploads/' + req.file.filename;
  res.json({ url });
});

// Serve frontend static files if any (optional)
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, ()=> console.log('Server running on port', PORT));
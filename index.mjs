import express from 'express';
import mysql from 'mysql2/promise';
import session from 'express-session';

const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({extended:true}));

function isAuthenticated(req, res, next) {
    if (req.session.authenticated) {
        next();
    } else {
        res.redirect('/login');
    }
}

app.use(session({
    secret: 'happy jungle',
    resave: false,
    saveUninitialized: false
}));

const pool = mysql.createPool({
    host: "arfo8ynm6olw6vpn.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "pxadak8hsk41e995",
    password: "iip59xe6feav9gmc",
    database: "d18964m1uguw03f5",
    connectionLimit: 10,
    waitForConnections: true
});

app.get('/', isAuthenticated, async (req, res) => { 
    res.render('home.ejs')
});

app.get('/updateAuthor', isAuthenticated, async (req, res) => {
    let authorId = req.query.id; 
    let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod FROM authors WHERE authorId = ?`;
    const [authorInfo] = await pool.query(sql, [authorId]);
    res.render('updateAuthor.ejs', {authorInfo})
});

app.post('/updateAuthor', isAuthenticated, async (req, res) => { 
    let authorId = req.body.authorId;
    let firstName = req.body.fn;
    let lastName = req.body.ln;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let sex = req.body.sex;
    let profession = req.body.profession;
    let country = req.body.country;
    let biography = req.body.biography;
    let portrait = req.body.portrait;
    let sql = `UPDATE authors 
               SET firstName = ?, lastName = ?, dob = ?, dod = ?, sex = ?, 
               profession = ?, country = ?, biography = ?, portrait = ? 
               WHERE authorId = ?`
    let sqlParams = [firstName, lastName, dob, dod, sex, profession, country, biography, portrait, authorId];
    await pool.query(sql, sqlParams);
    res.redirect('/authors');
});

app.get('/quotes', isAuthenticated, async (req, res) => { 
    let sql = `SELECT quoteId, quote FROM quotes`;
    const [quotes] = await pool.query(sql);
    res.render('quotes.ejs', {quotes})
});

app.get('/updateQuote', isAuthenticated, async (req, res) => { 
    let quoteId = req.query.quoteId;
    let sql = `SELECT * FROM quotes WHERE quoteId = ?`;
    const [quoteInfo] = await pool.query(sql, [quoteId]);
    let sqlAuthors = `SELECT authorId, firstName, lastName FROM authors`;
    const [authors] = await pool.query(sqlAuthors);
    res.render('updateQuote.ejs', {quoteInfo, authors})
});

app.post('/updateQuote', isAuthenticated, async (req, res) => {
    let quoteId = req.body.quoteId;
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    let category = req.body.category;
    let sql = `UPDATE quotes SET quote = ?, authorId = ?, category = ? WHERE quoteId = ?`;
    let sqlParams = [quote, authorId, category, quoteId];
    await pool.query(sql, sqlParams);
    res.redirect('/quotes');
});

app.get('/authors', isAuthenticated, async (req, res) => { 
    let sql = `SELECT authorId, firstName, lastName FROM authors ORDER BY lastName`;
    const [rows] = await pool.query(sql);
    res.render('authors.ejs', {rows})
});

app.get('/addAuthor', isAuthenticated, async (req, res) => { 
    res.render('addAuthor.ejs')
});

app.get('/addQuote', isAuthenticated, async (req, res) => { 
    let sqlAuthors = `SELECT authorId, firstName, lastName FROM authors ORDER BY firstName`;
    const [authors] = await pool.query(sqlAuthors);
    let sqlCategories = `SELECT DISTINCT category FROM quotes ORDER BY category`;
    const [categoryRows] = await pool.query(sqlCategories);
    res.render('addQuote.ejs', { authors, categoryRows });
});

app.post('/addAuthor', isAuthenticated, async (req, res) => { 
    let firstName = req.body.fn;
    let lastName = req.body.ln;
    let dob = req.body.dob;
    let dod = req.body.dod;
    let sex = req.body.sex;
    let profession = req.body.profession;
    let country = req.body.country;
    let biography = req.body.biography;
    let portrait = req.body.portrait;
    let sql = `INSERT INTO authors (firstName, lastName, dob, dod, sex, profession, country, biography, portrait) VALUES (?, ?, ?, ?, ?, ? ,?,? ,?)`;
    let sqlParams = [firstName, lastName, dob, dod, sex, profession, country, biography, portrait];
    const [rows] = await pool.query(sql, sqlParams);
    res.render('addAuthor.ejs')
});


app.post('/addQuote', isAuthenticated, async (req, res) => { 
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    let category = req.body.category;
    let sql = `INSERT INTO quotes (quote, authorId, category) VALUES (?, ?, ?)`;
    let sqlParams = [quote, authorId, category];
    const [rows] = await pool.query(sql, sqlParams);
    res.render('addQuote.ejs')
});

app.get('/deleteAuthor', isAuthenticated, async (req, res) => {
    let authorId = req.query.id;
    if (authorId) {
        await pool.query(`DELETE FROM quotes WHERE authorId = ?`, [authorId]);
        let sql = `DELETE FROM authors WHERE authorId = ?`;
        await pool.query(sql, [authorId]);
    }
    res.redirect('/authors');
});

app.get('/deleteQuote', isAuthenticated, async (req, res) => { 
    let quoteId = req.query.id;
    if (quoteId) {
        let sql = `DELETE FROM quotes WHERE quoteId = ?`;
        await pool.query(sql, [quoteId]);
    }
    res.redirect('/quotes');
});

app.get('/login', (req, res) => {
    res.render('login.ejs');
});

app.post('/login', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    let sql = `SELECT * FROM users WHERE username = ?`;
    const [rows] = await pool.query(sql, [username]);
    if (rows.length > 0 && rows[0].password === password) {
        req.session.authenticated = true;
        res.redirect('/');
    }
    else {
        res.render('login.ejs', { error: "Invalid username or password" });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});

app.listen(3000, ()=>{
    console.log("Express server running")
})
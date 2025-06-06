require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 3000;
app.get("/", (req, res) => res.send("Express on Vercel"));

// Middleware
app.use(express.json());
app.use(cors({
    origin: 'http://localhost:5173',
    credentials: true
}));


// JWT Middleware
function verifyToken(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
        return res.status(401).send({ error: 'Unauthorized access' });
    }

    jwt.verify(token, process.env.JWT_SECRET_KEY, (err, decoded) => {
        if (err) {
            return res.status(403).send({ error: 'Forbidden access' });
        }
        req.user = decoded;
        next();
    });
}



const client = new MongoClient(process.env.MONGODB_URI, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {


        const database = client.db('articlesDB');
        const articlesCollection = database.collection('articles');

        app.get('/articles', async (req, res) => {
            const allarticles = await articlesCollection.find().toArray();
            res.send(allarticles);
        });

        app.post('/add-articles', async (req, res) => {
            const postData = req.body;
            const result = await articlesCollection.insertOne(postData);
            res.send(result);
        });

        app.get('/my-articles/:email', async (req, res) => {
            const email = req.params.email;
            const articles = await articlesCollection.find({ userEmail: email }).toArray();
            res.send(articles);
        });















        // await client.db("admin").command({ ping: 1 });
        // console.log("Pinged your deployment. You successfully connected to MongoDB!");

    } finally {

        // await client.close();
    }
}
run().catch(console.dir);




app.get('/', (req, res) => {
    res.send('Welcome To Educational  Server');
});

app.listen(port, () => {
    // console.log(`Server is running on port ${port}`);
});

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


function verifyJWT(req, res, next) {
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

        app.post('/jwt', (req, res) => {
            const user = { email: req.body.email }
            console.log(user);
            // token Cration
            const token = jwt.sign(user, process.env.JWT_SECRET_KEY, {
                expiresIn: '7d',
            })
            res.send({ token, message: 'jwt Created' })

        })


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
            try {
                const authHeader = req?.headers?.authorization;

                if (!authHeader || !authHeader.startsWith('Bearer ')) {
                    return res.status(401).send({ message: 'Unauthorized access. Token missing or invalid.' });
                }

                const token = authHeader.split(' ')[1];

                jwt.verify(token, process.env.JWT_SECRET_KEY, async (err, decoded) => {
                    if (err) {
                        console.log('JWT verification error:', err);
                        return res.status(403).send({ message: 'Forbidden access. Invalid token.' });
                    }

                    const email = req.params.email;

                    // ✅ Token valid হলে তবেই data fetch
                    if (decoded?.email !== email) {
                        return res.status(403).send({ message: 'Forbidden. Email mismatch.' });
                    }

                    const filter = { authorEmail: email };
                    const articles = await articlesCollection.find(filter).toArray();
                    console.log(articles);
                    res.send(articles);
                });

            } catch (error) {
                console.error('Server error:', error);
                res.status(500).send({ message: 'Server error.' });
            }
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

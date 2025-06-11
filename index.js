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
    origin: 'https://knowspire-49d88.web.app',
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
        const articleCommentCollection = database.collection('comment');

        app.post('/jwt', (req, res) => {
            const user = { email: req.body.email }
            // console.log(user);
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

        //======================
        // Get single item =======================================================================================>>
        app.get('/details/:id', async (req, res) => {
            const id = req.params.id;
            const result = await articlesCollection.findOne({ _id: new ObjectId(id) });
            res.send(result);
        });


        // Update full item =====================================================================================>>
        app.put('/articles/:id', async (req, res) => {
            const id = req.params.id;
            const updatedItem = req.body;
            const result = await articlesCollection.updateOne(
                { _id: new ObjectId(id) },
                { $set: updatedItem }
            );
            res.send(result);
        });




        //===========================


        // Get comments for a article====================================>
        app.get('/articles/:id/comments', async (req, res) => {
            try {
                const { id } = req.params;
                const comments = await articleCommentCollection.find({ articleId: id }).toArray();
                res.send(comments);
            } catch (error) {
                res.status(500).send({ error: 'Failed to fetch comments' });
            }
        });


        // Add comment===================================================>>
        app.post('/articles/:id/comments', async (req, res) => {
            try {
                const { id } = req.params;
                const comment = req.body;

                if (!comment.user || !comment.text) {
                    return res.status(400).send({ error: 'Missing required fields' });
                }

                comment.articleId = id;
                comment.createdAt = new Date();
               

                const result = await articleCommentCollection.insertOne(comment);
                res.send(result);
            } catch (error) {
                res.status(500).send({ error: 'Failed to add comment' });
            }
        });

        // Like/unlike article========================================>
        app.patch('/articles/:id/like', async (req, res) => {
            try {
                const { id } = req.params;
                const { action, userEmail } = req.body;

                const update = action === 'like'
                    ? { $addToSet: { likedBy: userEmail } }
                    : { $pull: { likedBy: userEmail } };

                const result = await articlesCollection.updateOne(
                    { _id: new ObjectId(id) },
                    update
                );

                res.send(result);
            } catch (error) {
                res.status(500).send({ error: 'Failed to update like status' });
            }
        });

        // Update comment====================================================>>
        app.put('/articles/:articleId/comments/:commentId', async (req, res) => {
            try {
                const { articleId, commentId } = req.params;
                const { text } = req.body;

                if (!text) {
                    return res.status(400).send({ error: 'Comment text is required' });
                }

                const result = await articleCommentCollection.updateOne(
                    { _id: new ObjectId(commentId), articleId },
                    { $set: { text, updatedAt: new Date() } }
                );

                if (result.matchedCount === 0) {
                    return res.status(404).send({ error: 'Comment not found' });
                }

                res.send(result);
            } catch (error) {
                res.status(500).send({ error: 'Failed to update comment' });
            }
        });

        // Delete comment=========================================================>
        app.delete('/articles/:articleId/comments/:commentId', async (req, res) => {
            try {
                const { articleId, commentId } = req.params;

                const comment = await articleCommentCollection.findOne({
                    _id: new ObjectId(commentId),
                    articleId
                });

                if (!comment) {
                    return res.status(404).send({ error: 'Comment not found' });
                }

                const result = await articleCommentCollection.deleteOne({
                    _id: new ObjectId(commentId),
                    articleId
                });

                res.send(result);
            } catch (error) {
                res.status(500).send({ error: 'Failed to delete comment' });
            }
        });


        // Delete item =================================================================================>>
        app.delete('/articles/:id', async (req, res) => {
            const id = req.params.id;
            const result = await articlesCollection.deleteOne({ _id: new ObjectId(id) });
            res.send(result);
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

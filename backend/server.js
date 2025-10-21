const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();

app.use(cors({
    origin: '*',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition']
}));

app.options('*', cors());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static('uploads'));
app.use('/pdfs', express.static('pdfs'));


const dirs = ['uploads', 'pdfs'];
dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir);
        console.log(`✅ Created ${dir}/ directory`);
    }
});


const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/portfolio_db';
const PORT = process.env.PORT || 7001;

mongoose.connect(MONGODB_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch(err => console.error('❌ MongoDB Error:', err));


const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);


const portfolioSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    personal: {
        fullName: { type: String, required: true },
        email: { type: String, required: true },
        phone: String,
        bio: String,
        photoPath: String
    },
    skills: {
        soft: [String],
        technical: [String]
    },
    education: [{
        institute: String,
        degree: String,
        year: String,
        grade: String
    }],
    experience: [{
        company: String,
        title: String,
        duration: String,
        responsibilities: String
    }],
    projects: [{
        title: String,
        description: String,
        technologies: String,
        link: String
    }],
    pdfPath: String,
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

const Portfolio = mongoose.model('Portfolio', portfolioSchema);


const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key_change_this_in_production';


const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access token required' });
    }
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};


app.post('/api/auth/register', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password required' });
        }
        
        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({
            email: normalizedEmail,
            password: hashedPassword
        });
        await user.save();
        
        const token = jwt.sign(
            { userId: user._id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );
        
        console.log('User registered:', normalizedEmail);
        res.status(201).json({
            message: 'User registered successfully',
            token,
            userId: user._id
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
});


app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password required' });
        }
        
        const normalizedEmail = email.toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const token = jwt.sign(
            { userId: user._id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );
        
        console.log(' User logged in:', normalizedEmail);
        res.json({
            message: 'Login successful',
            token,
            userId: user._id
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});


app.post('/api/portfolio', authenticateToken, async (req, res) => {
    try {
        console.log(' Saving portfolio for user:', req.user.userId);
        const { personal, skills, education, experience, projects } = req.body;
        
        if (!personal || !personal.fullName || !personal.email) {
            return res.status(400).json({ error: 'Personal information required' });
        }
        
        let photoPath = null;
        if (personal.photoData) {
            try {
                const base64Data = personal.photoData.replace(/^data:image\/\w+;base64,/, '');
                const buffer = Buffer.from(base64Data, 'base64');
                const filename = `photo_${req.user.userId}_${Date.now()}.png`;
                photoPath = path.join('uploads', filename);
                fs.writeFileSync(photoPath, buffer);
                console.log(' Photo saved:', photoPath);
            } catch (photoError) {
                console.error('Photo save error:', photoError);
            }
        }
        
        let portfolio = await Portfolio.findOne({ userId: req.user.userId });
        
        if (portfolio) {
            portfolio.personal = { ...personal, photoPath: photoPath || portfolio.personal.photoPath };
            portfolio.skills = skills || { soft: [], technical: [] };
            portfolio.education = education || [];
            portfolio.experience = experience || [];
            portfolio.projects = projects || [];
            portfolio.updatedAt = Date.now();
        } else {
            portfolio = new Portfolio({
                userId: req.user.userId,
                personal: { ...personal, photoPath },
                skills: skills || { soft: [], technical: [] },
                education: education || [],
                experience: experience || [],
                projects: projects || []
            });
        }
        
        await portfolio.save();
        console.log('✅ Portfolio saved successfully!');
        res.json({
            message: 'Portfolio saved successfully',
            portfolioId: portfolio._id
        });
    } catch (error) {
        console.error('Portfolio save error:', error);
        res.status(500).json({ error: 'Failed to save portfolio' });
    }
});


app.get('/api/portfolio', authenticateToken, async (req, res) => {
    try {
        const portfolio = await Portfolio.findOne({ userId: req.user.userId });
        if (!portfolio) {
            return res.status(404).json({ error: 'Portfolio not found' });
        }
        res.json(portfolio);
    } catch (error) {
        console.error('Get portfolio error:', error);
        res.status(500).json({ error: 'Failed to fetch portfolio' });
    }
});


app.post('/api/portfolio/generate-pdf', authenticateToken, async (req, res) => {
    console.log('📄 PDF Generation Started for user:', req.user.userId);
    
    try {
        const portfolio = await Portfolio.findOne({ userId: req.user.userId });
        
        if (!portfolio) {
            return res.status(404).json({ error: 'Portfolio not found' });
        }
        
        const pdfFilename = `portfolio_${req.user.userId}_${Date.now()}.pdf`;
        const pdfPath = path.join('pdfs', pdfFilename);
        const absolutePdfPath = path.resolve(pdfPath);
        
        const doc = new PDFDocument({ margin: 50 });
        const writeStream = fs.createWriteStream(absolutePdfPath);
        doc.pipe(writeStream);
        
        
        doc.rect(0, 0, doc.page.width, 150).fill('#667eea');
        
       
        if (portfolio.personal.photoPath && fs.existsSync(portfolio.personal.photoPath)) {
            try {
                doc.image(portfolio.personal.photoPath, 50, 30, { width: 100, height: 100 });
            } catch (e) {
                console.log('Photo error:', e.message);
            }
        }
        
        
        doc.fontSize(28).fillColor('#ffffff').text(portfolio.personal.fullName, 170, 50);
        doc.fontSize(12).text(portfolio.personal.email, 170, 85);
        if (portfolio.personal.phone) {
            doc.fontSize(12).text(portfolio.personal.phone, 170, 105);
        }
        doc.fillColor('#000000');
        
        
        doc.moveDown(6);
        doc.fontSize(16).fillColor('#667eea').text('Professional Summary', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(11).fillColor('#000000').text(portfolio.personal.bio || '', { align: 'justify' });
        
        
        if (portfolio.skills && (portfolio.skills.soft?.length > 0 || portfolio.skills.technical?.length > 0)) {
            doc.moveDown(2);
            doc.fontSize(16).fillColor('#667eea').text('Skills', { underline: true });
            doc.moveDown(0.5);
            
            if (portfolio.skills.technical?.length > 0) {
                doc.fontSize(12).fillColor('#000000').text('Technical Skills:');
                doc.fontSize(10).text(portfolio.skills.technical.join(' • '), { indent: 20 });
            }
            
            if (portfolio.skills.soft?.length > 0) {
                doc.moveDown(0.5);
                doc.fontSize(12).text('Soft Skills:');
                doc.fontSize(10).text(portfolio.skills.soft.join(' • '), { indent: 20 });
            }
        }
        
        
        if (portfolio.education?.length > 0) {
            doc.moveDown(2);
            doc.fontSize(16).fillColor('#667eea').text('Education', { underline: true });
            doc.moveDown(0.5);
            portfolio.education.forEach(edu => {
                doc.fontSize(12).fillColor('#000000').text(`${edu.degree} (${edu.year})`);
                doc.fontSize(10).text(edu.institute, { indent: 20 });
                if (edu.grade) {
                    doc.fontSize(10).fillColor('#666666').text(`Grade: ${edu.grade}`, { indent: 20 });
                }
                doc.fillColor('#000000');
                doc.moveDown(0.5);
            });
        }
        
        
        if (portfolio.experience?.length > 0) {
            doc.moveDown(2);
            doc.fontSize(16).fillColor('#667eea').text('Work Experience', { underline: true });
            doc.moveDown(0.5);
            portfolio.experience.forEach(exp => {
                doc.fontSize(12).fillColor('#000000').text(`${exp.title} at ${exp.company}`);
                doc.fontSize(9).fillColor('#888888').text(exp.duration, { indent: 20 });
                doc.fontSize(10).fillColor('#000000').text(exp.responsibilities || '', { indent: 20 });
                doc.moveDown(0.5);
            });
        }
        
      
        if (portfolio.projects?.length > 0) {
            doc.moveDown(2);
            doc.fontSize(16).fillColor('#667eea').text('Projects', { underline: true });
            doc.moveDown(0.5);
            portfolio.projects.forEach(proj => {
                doc.fontSize(12).fillColor('#000000').text(proj.title);
                doc.fontSize(10).text(proj.description, { indent: 20 });
                if (proj.technologies) {
                    doc.fontSize(9).fillColor('#666666').text(`Tech: ${proj.technologies}`, { indent: 20 });
                }
                if (proj.link) {
                    doc.fontSize(9).fillColor('#4facfe').text(proj.link, { indent: 20 });
                }
                doc.fillColor('#000000');
                doc.moveDown(0.5);
            });
        }
        
        doc.end();
        
        writeStream.on('finish', async () => {
            const stats = fs.statSync(absolutePdfPath);
            console.log('PDF file verified - Size:', stats.size, 'bytes');
            
            portfolio.pdfPath = pdfPath;
            await portfolio.save();
            console.log('PDF path saved to database');
            
            res.json({
                message: 'PDF generated successfully',
                downloadUrl: `http://localhost:${PORT}/pdfs/${pdfFilename}`,
                fileSize: stats.size
            });
        });
        
        writeStream.on('error', (err) => {
            console.error('PDF write error:', err);
            res.status(500).json({ error: 'Failed to write PDF' });
        });
        
    } catch (error) {
        console.error('PDF generation error:', error);
        res.status(500).json({ error: 'Failed to generate PDF' });
    }
});


app.get('/api/portfolio/download-pdf', async (req, res) => {
    try {
        console.log('⬇️ Download PDF request received');
        const authHeader = req.headers['authorization'];
        const headerToken = authHeader && authHeader.split(' ')[1];
        const queryToken = req.query.token;
        const token = headerToken || queryToken;
        
        if (!token) {
            console.log('No token provided');
            return res.status(401).send('Token required');
        }
        
        
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
            console.log('Token verified for user:', decoded.userId);
        } catch (err) {
            console.log('Invalid token');
            return res.status(403).send('Invalid token');
        }
        
       
        const portfolio = await Portfolio.findOne({ userId: decoded.userId });
        
        if (!portfolio || !portfolio.pdfPath) {
            console.log('PDF not found in database');
            return res.status(404).send('PDF not found. Please generate it first.');
        }
        
        const absolutePath = path.resolve(portfolio.pdfPath);
        console.log('PDF path:', absolutePath);
        
        if (!fs.existsSync(absolutePath)) {
            console.log('PDF file does not exist on disk');
            return res.status(404).send('PDF file not found on server');
        }
        
        const filename = `${portfolio.personal.fullName.replace(/\s+/g, '_')}_Portfolio.pdf`;
        console.log('Sending file:', filename);
        
        
        res.download(absolutePath, filename, (err) => {
            if (err) {
                console.error('Download error:', err);
                if (!res.headersSent) {
                    res.status(500).send('Download failed');
                }
            } else {
                console.log('PDF download completed successfully');
            }
        });
        
    } catch (error) {
        console.error('Download error:', error);
        res.status(500).send('Download failed: ' + error.message);
    }
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        port: PORT,
        mongodb: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
    });
});


app.get('/', (req, res) => {
    res.json({
        message: 'Portfolio Generator API',
        version: '2.0.0',
        status: 'Running',
        endpoints: {
            health: '/api/health',
            register: 'POST /api/auth/register',
            login: 'POST /api/auth/login',
            savePortfolio: 'POST /api/portfolio',
            getPortfolio: 'GET /api/portfolio',
            generatePDF: 'POST /api/portfolio/generate-pdf',
            downloadPDF: 'GET /api/portfolio/download-pdf'
        }
    });
});

// Start server
app.listen(PORT, () => {
    console.log('='.repeat(60));
    console.log(' PORTFOLIO GENERATOR SERVER');
    console.log('='.repeat(60));
    console.log(` Server URL: http://localhost:${PORT}`);
    console.log(` MongoDB: ${mongoose.connection.readyState === 1 ? ' Connected' : ' Connecting...'}`);
    console.log(`Uploads: ${path.resolve('uploads')}`);
    console.log(` PDFs: ${path.resolve('pdfs')}`);
    console.log('='.repeat(60));
});

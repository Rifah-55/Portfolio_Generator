
let portfolioData = {
    personal: {},
    skills: { soft: [], technical: [] },
    education: [],
    experience: [],
    projects: []
};

const API_BASE_URL = 'http://localhost:7001';


function showPage(pageId) {
    document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');
}

function showWelcome() { showPage('welcomePage'); }
function showGetStarted() { showPage('getStartedPage'); }
function showLogin() { showPage('loginPage'); }
function showRegister() { showPage('registerPage'); }
function continueAsGuest() { showPage('guestPage'); }
function showHome() { showPage('homePage'); }
function showPersonalInfo() { showPage('personalInfoPage'); }
function showSkills() { showPage('skillsPage'); }
function showEducation() { showPage('educationPage'); }
function showExperience() { showPage('experiencePage'); }
function showProjects() { showPage('projectsPage'); }
function showConfirmation() { generatePreview(); showPage('confirmationPage'); }


async function handleRegister(event) {
    event.preventDefault();
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    
    if (password !== confirmPassword) { alert('Passwords do not match!'); return; }
    if (password.length < 6) { alert('Password must be at least 6 characters'); return; }
    
    try {
        const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('userId', data.userId);
            alert('Registration successful!');
            showHome();
        } else {
            alert(data.error || 'Registration failed');
        }
    } catch (err) {
        console.error('Register error:', err);
        alert('Server not running. Start backend with: node server.js');
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (res.ok) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('userId', data.userId);
            alert('Login successful!');
            showHome();
        } else {
            alert(data.error || 'Login failed');
        }
    } catch (err) {
        console.error('Login error:', err);
        alert('Server not running. Start backend with: node server.js');
    }
}


document.addEventListener('DOMContentLoaded', function() {
    const photoInput = document.getElementById('photo');
    if (photoInput) photoInput.addEventListener('change', handlePhotoUpload);
    setupSkillsInput();
});

function handlePhotoUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            document.getElementById('photoPreview').innerHTML = `<img src="${e.target.result}" alt="Preview">`;
            portfolioData.personal.photoData = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

function savePersonalInfo() {
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const bio = document.getElementById('bio').value;
    
    if (!fullName || !email || !phone || !bio) {
        alert('Please fill all required fields');
        return;
    }
    
    portfolioData.personal = { fullName, email, phone, bio, photoData: portfolioData.personal.photoData || null };
    showSkills();
}


function setupSkillsInput() {
    const softSkillInput = document.getElementById('softSkillInput');
    const technicalSkillInput = document.getElementById('technicalSkillInput');
    
    if (softSkillInput) {
        softSkillInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                addSkill('soft', this.value);
                this.value = '';
            }
        });
    }
    
    if (technicalSkillInput) {
        technicalSkillInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                addSkill('technical', this.value);
                this.value = '';
            }
        });
    }
}

function addSkill(type, skill) {
    if (!skill.trim()) return;
    const container = type === 'soft' ? document.getElementById('softSkillsContainer') : document.getElementById('technicalSkillsContainer');
    const skillTag = document.createElement('div');
    skillTag.className = 'skill-tag';
    skillTag.innerHTML = `${skill}<span class="remove" onclick="removeSkill(this, '${type}', '${skill}')">×</span>`;
    container.appendChild(skillTag);
    portfolioData.skills[type].push(skill);
}

function removeSkill(element, type, skill) {
    element.parentElement.remove();
    const index = portfolioData.skills[type].indexOf(skill);
    if (index > -1) portfolioData.skills[type].splice(index, 1);
}

function saveSkills() { showEducation(); }


let educationCount = 0;
function addEducationEntry() {
    educationCount++;
    const entry = document.createElement('div');
    entry.className = 'entry';
    entry.id = `education-${educationCount}`;
    entry.innerHTML = `
        <div class="entry-header">
            <h4> Education #${educationCount}</h4>
            <button type="button" class="remove-entry" onclick="removeEntry('education-${educationCount}')">Remove</button>
        </div>
        <div class="form-group"><label>Institute</label><input type="text" id="edu-institute-${educationCount}" placeholder="e.g., Harvard University"></div>
        <div class="form-group"><label>Degree</label><input type="text" id="edu-degree-${educationCount}" placeholder="e.g., Bachelor of Science"></div>
        <div class="form-group"><label>Year</label><input type="text" id="edu-year-${educationCount}" placeholder="e.g., 2020-2024"></div>
        <div class="form-group"><label>Grade <span class="optional">(Optional)</span></label><input type="text" id="edu-grade-${educationCount}" placeholder="e.g., 3.8/4.0"></div>
    `;
    document.getElementById('educationEntries').appendChild(entry);
}

function saveEducation() {
    portfolioData.education = [];
    document.querySelectorAll('#educationEntries .entry').forEach(entry => {
        const id = entry.id.split('-')[1];
        const institute = document.getElementById(`edu-institute-${id}`)?.value;
        const degree = document.getElementById(`edu-degree-${id}`)?.value;
        const year = document.getElementById(`edu-year-${id}`)?.value;
        const grade = document.getElementById(`edu-grade-${id}`)?.value;
        if (institute && degree && year) portfolioData.education.push({ institute, degree, year, grade });
    });
    showExperience();
}


let experienceCount = 0;
function addExperienceEntry() {
    experienceCount++;
    const entry = document.createElement('div');
    entry.className = 'entry';
    entry.id = `experience-${experienceCount}`;
    entry.innerHTML = `
        <div class="entry-header">
            <h4> Experience #${experienceCount}</h4>
            <button type="button" class="remove-entry" onclick="removeEntry('experience-${experienceCount}')">Remove</button>
        </div>
        <div class="form-group"><label>Company</label><input type="text" id="exp-company-${experienceCount}" placeholder="e.g., Google"></div>
        <div class="form-group"><label>Title</label><input type="text" id="exp-title-${experienceCount}" placeholder="e.g., Software Engineer"></div>
        <div class="form-group"><label>Duration</label><input type="text" id="exp-duration-${experienceCount}" placeholder="e.g., Jan 2020 - Dec 2022"></div>
        <div class="form-group"><label>Responsibilities</label><textarea id="exp-resp-${experienceCount}" rows="4" placeholder="Describe your role..."></textarea></div>
    `;
    document.getElementById('experienceEntries').appendChild(entry);
}

function saveExperience() {
    portfolioData.experience = [];
    document.querySelectorAll('#experienceEntries .entry').forEach(entry => {
        const id = entry.id.split('-')[1];
        const company = document.getElementById(`exp-company-${id}`)?.value;
        const title = document.getElementById(`exp-title-${id}`)?.value;
        const duration = document.getElementById(`exp-duration-${id}`)?.value;
        const responsibilities = document.getElementById(`exp-resp-${id}`)?.value;
        if (company && title && duration) portfolioData.experience.push({ company, title, duration, responsibilities });
    });
    showProjects();
}


let projectCount = 0;
function addProjectEntry() {
    projectCount++;
    const entry = document.createElement('div');
    entry.className = 'entry';
    entry.id = `project-${projectCount}`;
    entry.innerHTML = `
        <div class="entry-header">
            <h4> Project #${projectCount}</h4>
            <button type="button" class="remove-entry" onclick="removeEntry('project-${projectCount}')">Remove</button>
        </div>
        <div class="form-group"><label>Title</label><input type="text" id="proj-title-${projectCount}" placeholder="e.g., E-commerce Platform"></div>
        <div class="form-group"><label>Description</label><textarea id="proj-desc-${projectCount}" rows="4" placeholder="Describe the project..."></textarea></div>
        <div class="form-group"><label>Technologies</label><input type="text" id="proj-tech-${projectCount}" placeholder="e.g., React, Node.js"></div>
        <div class="form-group"><label>Link <span class="optional">(Optional)</span></label><input type="text" id="proj-link-${projectCount}" placeholder="e.g., https://github.com/..."></div>
    `;
    document.getElementById('projectEntries').appendChild(entry);
}

function saveProjects() {
    portfolioData.projects = [];
    document.querySelectorAll('#projectEntries .entry').forEach(entry => {
        const id = entry.id.split('-')[1];
        const title = document.getElementById(`proj-title-${id}`)?.value;
        const description = document.getElementById(`proj-desc-${id}`)?.value;
        const technologies = document.getElementById(`proj-tech-${id}`)?.value;
        const link = document.getElementById(`proj-link-${id}`)?.value;
        if (title && description) portfolioData.projects.push({ title, description, technologies, link });
    });
    showConfirmation();
}

function removeEntry(entryId) { document.getElementById(entryId).remove(); }


function generatePreview() {
    let html = `<div class="preview-section"><h3>Personal Information</h3>
        <p><strong>Name:</strong> ${portfolioData.personal.fullName}</p>
        <p><strong>Email:</strong> ${portfolioData.personal.email}</p>
        <p><strong>Phone:</strong> ${portfolioData.personal.phone}</p>
        <p><strong>Bio:</strong> ${portfolioData.personal.bio}</p></div>`;
    
    if (portfolioData.skills.soft.length || portfolioData.skills.technical.length) {
        html += `<div class="preview-section"><h3>Skills</h3>`;
        if (portfolioData.skills.soft.length) html += `<p><strong>Soft:</strong> ${portfolioData.skills.soft.join(', ')}</p>`;
        if (portfolioData.skills.technical.length) html += `<p><strong>Technical:</strong> ${portfolioData.skills.technical.join(', ')}</p>`;
        html += '</div>';
    }
    
    if (portfolioData.education.length) {
        html += '<div class="preview-section"><h3>Education</h3><ul>';
        portfolioData.education.forEach(e => html += `<li><strong>${e.degree}</strong> - ${e.institute} (${e.year})${e.grade ? ' - ' + e.grade : ''}</li>`);
        html += '</ul></div>';
    }
    
    if (portfolioData.experience.length) {
        html += '<div class="preview-section"><h3>Experience</h3><ul>';
        portfolioData.experience.forEach(e => html += `<li><strong>${e.title}</strong> at ${e.company} (${e.duration})<br>${e.responsibilities}</li>`);
        html += '</ul></div>';
    }
    
    if (portfolioData.projects.length) {
        html += '<div class="preview-section"><h3>Projects</h3><ul>';
        portfolioData.projects.forEach(p => html += `<li><strong>${p.title}</strong><br>${p.description}${p.technologies ? '<br><em>Tech: ' + p.technologies + '</em>' : ''}${p.link ? '<br><a href="' + p.link + '" style="color:#4facfe;">' + p.link + '</a>' : ''}</li>`);
        html += '</ul></div>';
    }
    
    document.getElementById('portfolioPreview').innerHTML = html;
}

async function submitPortfolio() {
    const token = localStorage.getItem('token');
    
    if (!token) { 
        alert('Please login first to save your portfolio.');
        return false;
    }
    
    try {
        console.log('Saving portfolio...');
        
        const saveRes = await fetch(`${API_BASE_URL}/api/portfolio`, {
            method: 'POST',
            headers: { 
                'Authorization': `Bearer ${token}`, 
                'Content-Type': 'application/json' 
            },
            body: JSON.stringify(portfolioData)
        });
        
        if (!saveRes.ok) {
            const errorData = await saveRes.json();
            throw new Error(errorData.error || 'Failed to save portfolio');
        }
        
        console.log(' Portfolio saved!');
        console.log(' Generating PDF...');
        
        const genRes = await fetch(`${API_BASE_URL}/api/portfolio/generate-pdf`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!genRes.ok) {
            throw new Error('Failed to generate PDF');
        }
        
        console.log('PDF generated!');
        
        
        const viewUrl = `portfolio-view.html?token=${token}`;
        window.open(viewUrl, '_blank');
        
        alert(' SUCCESS!\n\n✓ Portfolio saved\n✓ PDF generated\n\nOpening portfolio view in new tab...');
        
    } catch (err) {
        console.error(' Error:', err);
        alert(' Error: ' + err.message);
    }
    
    return false;
}


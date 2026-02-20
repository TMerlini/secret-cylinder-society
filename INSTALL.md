# Installation Guide

## Prerequisites Installation

### Windows

#### 1. Install Node.js and npm

Download and install Node.js from: https://nodejs.org/
- Choose the LTS version (recommended)
- This will also install npm

Verify installation:
```powershell
node --version
npm --version
```

#### 2. Install Python

Download and install Python from: https://www.python.org/downloads/
- Choose Python 3.8 or newer
- **IMPORTANT**: Check "Add Python to PATH" during installation

Verify installation:
```powershell
python --version
pip --version
```

#### 3. Restart Terminal

After installing Node.js and Python, **close and reopen your terminal** so PATH changes take effect.

## Installing Project Dependencies

Once Node.js and Python are installed, run these commands:

### 1. Install Contract Dependencies

```powershell
cd contracts
npm install
```

### 2. Install Backend Dependencies

```powershell
cd ..\backend
npm install
pip install -r requirements.txt
```

### 3. Install Frontend Dependencies

```powershell
cd ..\frontend
npm install
```

## Quick Install Script

You can also run all installations at once. From the project root:

```powershell
# Contracts
cd contracts; npm install; cd ..

# Backend
cd backend; npm install; pip install -r requirements.txt; cd ..

# Frontend
cd frontend; npm install; cd ..
```

## Verify Installation

After installation, verify everything is set up:

```powershell
# Check Node.js
node --version
npm --version

# Check Python
python --version
pip --version

# Check if packages are installed (from contracts directory)
cd contracts
npm list --depth=0
```

## Next Steps

After installing dependencies:

1. **Set up environment variables** (see SETUP.md)
2. **Start backend server**: `cd backend && npm start`
3. **Start frontend**: `cd frontend && npm run dev`
4. **Deploy contracts** (see SETUP.md)

## Troubleshooting

### npm command not found
- Make sure Node.js is installed and added to PATH
- Restart your terminal after installing Node.js
- Try using `node.exe` and `npm.cmd` instead

### Python command not found
- Make sure Python is installed and added to PATH
- During Python installation, check "Add Python to PATH"
- Restart your terminal after installing Python
- Try using `python3` or `py` instead

### pip command not found
- Make sure Python is installed with pip
- Try `python -m pip` instead of `pip`
- Or use `python -m pip install -r requirements.txt`

### Permission errors on Windows
- Run PowerShell/Command Prompt as Administrator
- Or use `npm install --global` for global packages


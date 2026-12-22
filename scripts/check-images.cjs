const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve('src/content/image-manifest.json');
const PUBLIC_IMAGES_DIR = path.resolve('public/images');
const MANIFEST = JSON.parse(fs.readFileSync(REPO_ROOT, 'utf8'));

let errors = [];
let warnings = [];

function isOptimisedFormat(filename) {
  const ext = path.extname(filename).toLowerCase();
  return ['.webp', '.avif', '.png', '.jpg', '.jpeg'].includes(ext);
}

function hasOptimisedVersion(filename) {
  const base = path.basename(filename, path.extname(filename));
  const optimisedNames = [
    base + '-sm.webp',
    base + '-sm.avif',
    base + '.webp',
    base + '.avif',
  ];
  return optimisedNames.some(n => fs.existsSync(path.join(PUBLIC_IMAGES_DIR, n)));
}

function validate() {
  for (const [levelKey, levelData] of Object.entries(MANIFEST.levels)) {
    if (!levelData.ageBand) {
      errors.push('Level ' + levelKey + ': missing ageBand');
    }
    if (!levelData.altText) {
      errors.push('Level ' + levelKey + ': missing altText');
    } else if (/^\s*(image|photo)\s*$/i.test(levelData.altText)) {
      errors.push('Level ' + levelKey + ': altText is generic');
    }
    if (!levelData.searchKeywords) {
      errors.push('Level ' + levelKey + ': missing searchKeywords');
    }
    if (!levelData.sourceFile) {
      errors.push('Level ' + levelKey + ': missing sourceFile');
    } else {
      const imgPath = path.join(PUBLIC_IMAGES_DIR, levelData.sourceFile);
      if (!fs.existsSync(imgPath)) {
        warnings.push('Level ' + levelKey + ': source file ' + levelData.sourceFile + ' not found');
      }
    }
  }

  for (const [sectionKey, sectionData] of Object.entries(MANIFEST.sections)) {
    if (!sectionData.altText) {
      errors.push('Section ' + sectionKey + ': missing altText');
    } else if (/^\s*(image|photo)\s*$/i.test(sectionData.altText)) {
      errors.push('Section ' + sectionKey + ': altText is generic');
    }
    if (!sectionData.searchKeywords) {
      errors.push('Section ' + sectionKey + ': missing searchKeywords');
    }
    if (sectionData.sourceFile) {
      const imgPath = path.join(PUBLIC_IMAGES_DIR, sectionData.sourceFile);
      if (!fs.existsSync(imgPath)) {
        warnings.push('Section ' + sectionKey + ': source file ' + sectionData.sourceFile + ' not found');
      }
    }
  }

  const publicImages = fs.readdirSync(PUBLIC_IMAGES_DIR).filter(f => f.endsWith('.jpg') || f.endsWith('.jpeg') || f.endsWith('.webp') || f.endsWith('.avif') || f.endsWith('.png'));

  for (const imgFile of publicImages) {
    const referenced = Object.values(MANIFEST.levels).some(l => l.sourceFile === imgFile) ||
                       Object.values(MANIFEST.sections).some(s => s.sourceFile === imgFile);

    if (!referenced) {
      warnings.push('Image ' + imgFile + ' not referenced in any manifest entry');
    }

    if (!isOptimisedFormat(imgFile)) {
      warnings.push('Image ' + imgFile + ': not using optimised format (WebP/AVIF)');
    } else if (!hasOptimisedVersion(imgFile)) {
      warnings.push('Image ' + imgFile + ': has optimised extension but missing -sm variant');
    }
  }

  const requiredLevels = ['creche', 'nursery', 'kindergarten', 'primary', 'jss', 'sss'];
  for (const level of requiredLevels) {
    if (!MANIFEST.levels[level]) {
      errors.push('Missing required level entry: ' + level);
    }
  }

  const requiredSections = ['hero', 'admin-portal', 'teacher-portal', 'student-portal', 'parent-portal', 'admissions', 'attendance', 'results', 'fees', 'cbt', 'library', 'sports', 'facilities', 'communication', 'contact', 'testimonials', 'pricing', 'faq'];
  for (const section of requiredSections) {
    if (!MANIFEST.sections[section]) {
      errors.push('Missing required section entry: ' + section);
    }
  }
}

validate();

console.log('=== Image-to-Content Mapping Validation ===');

if (errors.length > 0) {
  console.error('ERRORS (will fail build):');
  for (const err of errors) {
    console.error('  - ' + err);
  }
} else {
  console.log('No errors found');
}

if (warnings.length > 0) {
  console.warn('WARNINGS:');
  for (const warn of warnings) {
    console.warn('  - ' + warn);
  }
}

if (errors.length > 0) {
  console.error('Build failed: image-to-content mapping validation errors');
  process.exit(1);
} else {
  console.log('All image mapping validations passed');
  process.exit(0);
}
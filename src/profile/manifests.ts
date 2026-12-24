// Package names in dependency files, read line by line: the files are anybody's.
const jsonKeys = (contents: string, sections: string[]) => {
    try {
        const data = JSON.parse(contents) as Record<string, unknown> | null;
        return sections.flatMap((section) => {
            const listed = data?.[section];
            // Only an object lists packages (a string would give one per character).
            return listed && typeof listed === 'object' && !Array.isArray(listed) ? Object.keys(listed).slice(0, 500) : [];
        });
    } catch {
        return [];
    }
};

const lines = (contents: string) => contents.split(/\r?\n/).map((line) => line.trim().slice(0, 500));
const all = (line: string, pattern: RegExp) => [...line.matchAll(pattern)].map((match) => match[1]);

function tomlKeys(contents: string, header: RegExp) {
    let inside = false;
    return lines(contents).flatMap((line) => {
        if (line.startsWith('[')) {
            inside = header.test(line);
            return [];
        }
        const key = inside && /^([A-Za-z0-9][\w.-]*)\s*=/.exec(line);
        return key ? [key[1]] : [];
    });
}

function goModules(contents: string) {
    let block = false;
    return lines(contents).flatMap((line) => {
        if (/^require\s*\($/.test(line)) block = true;
        else if (line === ')') block = false;
        else {
            const found = (block ? /^(\S+)\s+v/ : /^require\s+(\S+)\s+v/).exec(line);
            if (found) return [found[1]];
        }
        return [];
    });
}

function read(file: string, contents: string): string[] {
    switch (file.toLowerCase()) {
        case 'composer.json':
            return jsonKeys(contents, ['require', 'require-dev']);
        case 'package.json':
            return jsonKeys(contents, ['dependencies', 'devDependencies', 'peerDependencies']);
        case 'requirements.txt':
            return lines(contents).flatMap((line) => (line.startsWith('#') || line.startsWith('-') ? [] : (/^[A-Za-z0-9][\w.-]*/.exec(line) ?? []).slice(0, 1).map((name) => name.replaceAll('_', '-'))));
        case 'pyproject.toml':
        case 'pipfile':
            return [
                ...lines(contents).flatMap((line) => all(line, /["']([A-Za-z0-9][\w.-]*)(?=["'\s[<>=~!;])/g)),
                ...tomlKeys(contents, /^\[(?:tool\.poetry\.(?:group\.[^.\]]+\.)?(?:dev-)?dependencies|packages|dev-packages)\]$/),
            ].map((name) => name.replaceAll('_', '-'));
        case 'gemfile':
            return lines(contents).flatMap((line) => all(line, /^gem\s+['"]([\w.-]+)['"]/g));
        case 'go.mod':
            return goModules(contents);
        case 'cargo.toml':
            return tomlKeys(contents, /^\[(?:dev-|build-)?dependencies\]$/);
        case 'pom.xml':
            return lines(contents).flatMap((line) => all(line, /<(?:groupId|artifactId)>\s*([\w.-]+)\s*<\//g));
        case 'build.gradle':
        case 'build.gradle.kts':
            return lines(contents).flatMap((line) => [...all(line, /['"]([\w.-]+):[\w.-]+(?::[^'"]*)?['"]/g), ...all(line, /\bid\s*\(?\s*['"]([\w.-]+)['"]/g)]);
        default:
            return [];
    }
}

export const packagesIn = (file: string, contents: string) => [...new Set(read(file, contents).map((name) => name.trim().toLowerCase()).filter(Boolean))].slice(0, 500);

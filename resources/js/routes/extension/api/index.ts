import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
export const packages = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: packages.url(options),
    method: 'get',
})

packages.definition = {
    methods: ["get","head"],
    url: '/api/extension/packages',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
packages.url = (options?: RouteQueryOptions) => {
    return packages.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
packages.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: packages.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
packages.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: packages.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
const packagesForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: packages.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
packagesForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: packages.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::packages
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:37
* @route '/api/extension/packages'
*/
packagesForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: packages.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

packages.form = packagesForm

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
export const fields = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: fields.url(args, options),
    method: 'get',
})

fields.definition = {
    methods: ["get","head"],
    url: '/api/extension/packages/{package}/fields',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
fields.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return fields.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
fields.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: fields.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
fields.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: fields.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
const fieldsForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: fields.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
fieldsForm.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: fields.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::fields
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:59
* @route '/api/extension/packages/{package}/fields'
*/
fieldsForm.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: fields.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

fields.form = fieldsForm

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::capture
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:67
* @route '/api/extension/jobs'
*/
export const capture = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: capture.url(options),
    method: 'post',
})

capture.definition = {
    methods: ["post"],
    url: '/api/extension/jobs',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::capture
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:67
* @route '/api/extension/jobs'
*/
capture.url = (options?: RouteQueryOptions) => {
    return capture.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::capture
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:67
* @route '/api/extension/jobs'
*/
capture.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: capture.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::capture
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:67
* @route '/api/extension/jobs'
*/
const captureForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: capture.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::capture
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:67
* @route '/api/extension/jobs'
*/
captureForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: capture.url(options),
    method: 'post',
})

capture.form = captureForm

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::answer
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:98
* @route '/api/extension/packages/{package}/answer'
*/
export const answer = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: answer.url(args, options),
    method: 'post',
})

answer.definition = {
    methods: ["post"],
    url: '/api/extension/packages/{package}/answer',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::answer
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:98
* @route '/api/extension/packages/{package}/answer'
*/
answer.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return answer.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::answer
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:98
* @route '/api/extension/packages/{package}/answer'
*/
answer.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: answer.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::answer
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:98
* @route '/api/extension/packages/{package}/answer'
*/
const answerForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: answer.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::answer
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:98
* @route '/api/extension/packages/{package}/answer'
*/
answerForm.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: answer.url(args, options),
    method: 'post',
})

answer.form = answerForm

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
export const resume = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: resume.url(args, options),
    method: 'get',
})

resume.definition = {
    methods: ["get","head"],
    url: '/api/extension/packages/{package}/resume.pdf',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
resume.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return resume.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
resume.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: resume.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
resume.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: resume.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
const resumeForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resume.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
resumeForm.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resume.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ExtensionApiController::resume
* @see app/Modules/Applications/Http/Controllers/ExtensionApiController.php:111
* @route '/api/extension/packages/{package}/resume.pdf'
*/
resumeForm.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resume.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

resume.form = resumeForm

const api = {
    packages: Object.assign(packages, packages),
    fields: Object.assign(fields, fields),
    capture: Object.assign(capture, capture),
    answer: Object.assign(answer, answer),
    resume: Object.assign(resume, resume),
}

export default api
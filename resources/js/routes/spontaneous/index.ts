import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/spontaneous',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::index
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:23
* @route '/spontaneous'
*/
indexForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::letter
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:31
* @route '/spontaneous/letter'
*/
export const letter = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: letter.url(options),
    method: 'post',
})

letter.definition = {
    methods: ["post"],
    url: '/spontaneous/letter',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::letter
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:31
* @route '/spontaneous/letter'
*/
letter.url = (options?: RouteQueryOptions) => {
    return letter.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::letter
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:31
* @route '/spontaneous/letter'
*/
letter.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: letter.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::letter
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:31
* @route '/spontaneous/letter'
*/
const letterForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: letter.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SpontaneousController::letter
* @see app/Modules/Applications/Http/Controllers/SpontaneousController.php:31
* @route '/spontaneous/letter'
*/
letterForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: letter.url(options),
    method: 'post',
})

letter.form = letterForm

const spontaneous = {
    index: Object.assign(index, index),
    letter: Object.assign(letter, letter),
}

export default spontaneous
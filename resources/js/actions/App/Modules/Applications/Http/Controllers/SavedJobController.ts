import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::toggle
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
export const toggle = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: toggle.url(args, options),
    method: 'post',
})

toggle.definition = {
    methods: ["post"],
    url: '/jobs/{job}/save',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::toggle
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
toggle.url = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { job: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { job: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            job: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        job: typeof args.job === 'object'
        ? args.job.id
        : args.job,
    }

    return toggle.definition.url
            .replace('{job}', parsedArgs.job.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::toggle
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
toggle.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: toggle.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::toggle
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
const toggleForm = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: toggle.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::toggle
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
toggleForm.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: toggle.url(args, options),
    method: 'post',
})

toggle.form = toggleForm

const SavedJobController = { toggle }

export default SavedJobController
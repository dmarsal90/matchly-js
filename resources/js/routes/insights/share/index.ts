import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
export const destroy = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/insights/share/{report}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
destroy.url = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { report: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { report: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            report: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        report: typeof args.report === 'object'
        ? args.report.id
        : args.report,
    }

    return destroy.definition.url
            .replace('{report}', parsedArgs.report.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
destroy.delete = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
const destroyForm = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SharedReportController::destroy
* @see app/Modules/Applications/Http/Controllers/SharedReportController.php:33
* @route '/insights/share/{report}'
*/
destroyForm.delete = (args: { report: number | { id: number } } | [report: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const share = {
    destroy: Object.assign(destroy, destroy),
}

export default share
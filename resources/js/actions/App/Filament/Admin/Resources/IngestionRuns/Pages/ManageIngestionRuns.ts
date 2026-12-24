import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../../../../wayfinder'
/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
const ManageIngestionRuns = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageIngestionRuns.url(options),
    method: 'get',
})

ManageIngestionRuns.definition = {
    methods: ["get","head"],
    url: '/admin/ingestion-runs',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
ManageIngestionRuns.url = (options?: RouteQueryOptions) => {
    return ManageIngestionRuns.definition.url + queryParams(options)
}

/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
ManageIngestionRuns.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageIngestionRuns.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
ManageIngestionRuns.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: ManageIngestionRuns.url(options),
    method: 'head',
})

/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
const ManageIngestionRunsForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageIngestionRuns.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
ManageIngestionRunsForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageIngestionRuns.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\IngestionRuns\Pages\ManageIngestionRuns::__invoke
* @see app/Filament/Admin/Resources/IngestionRuns/Pages/ManageIngestionRuns.php:7
* @route '/admin/ingestion-runs'
*/
ManageIngestionRunsForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageIngestionRuns.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

ManageIngestionRuns.form = ManageIngestionRunsForm

export default ManageIngestionRuns
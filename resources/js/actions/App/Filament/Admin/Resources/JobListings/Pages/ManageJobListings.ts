import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../../../../wayfinder'
/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
const ManageJobListings = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageJobListings.url(options),
    method: 'get',
})

ManageJobListings.definition = {
    methods: ["get","head"],
    url: '/admin/job-listings',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
ManageJobListings.url = (options?: RouteQueryOptions) => {
    return ManageJobListings.definition.url + queryParams(options)
}

/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
ManageJobListings.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: ManageJobListings.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
ManageJobListings.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: ManageJobListings.url(options),
    method: 'head',
})

/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
const ManageJobListingsForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageJobListings.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
ManageJobListingsForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageJobListings.url(options),
    method: 'get',
})

/**
* @see \App\Filament\Admin\Resources\JobListings\Pages\ManageJobListings::__invoke
* @see app/Filament/Admin/Resources/JobListings/Pages/ManageJobListings.php:7
* @route '/admin/job-listings'
*/
ManageJobListingsForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: ManageJobListings.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

ManageJobListings.form = ManageJobListingsForm

export default ManageJobListings